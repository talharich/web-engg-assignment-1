// API tests: node --test (built into Node) + supertest, against a real MongoDB test database.
// Run with:  npm test   (MongoDB must be running; uses MONGODB_URI_TEST and wipes it)
import 'dotenv/config';
process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

const { createApp } = await import('../src/app.js');
const { seedDatabase } = await import('../src/seed.js');
const { User } = await import('../src/models.js');

const TEST_URI = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/campus_scheduler_test';
const PASSWORD = 'Test-pass-123';
const app = createApp();
let ids = {};

async function signedIn(email) {
  const agent = request.agent(app);   // keeps the login cookie between requests
  await agent.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return agent;
}
const publicList = async (query = '') => (await request(app).get(`/api/sessions${query}`).expect(200)).body.sessions;
const newSession = (over = {}) => ({
  title: 'Git for Group Projects', speaker: 'Ali Raza', track: 'Web', room: ids.lab,
  day: 1, start: '16:00', end: '17:00', expected: 12, ...over,
});

before(async () => {
  if (TEST_URI === process.env.MONGODB_URI) throw new Error('MONGODB_URI_TEST must be a different database from MONGODB_URI.');
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });
  const { rooms, sessions } = await seedDatabase(PASSWORD);
  ids = {
    auditorium: String(rooms.Auditorium._id), b204: String(rooms['Room B204']._id), lab: String(rooms['Lab C12']._id),
    keynote: String(sessions[0]._id), prompting: String(sessions[1]._id), secure: String(sessions[2]._id),
    cvClinic: String(sessions[3]._id), mlBudget: String(sessions[5]._id), password: String(sessions[7]._id),
  };
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Normal operations', () => {
  it('lists the 8 approved sessions and hides the pending proposal', async () => {
    const list = await publicList();
    assert.equal(list.length, 8);
    assert.ok(!list.some((s) => s.status !== 'approved'));
  });

  it('filters by track and day, and searches title or speaker', async () => {
    assert.deepEqual((await publicList('?track=Security&day=1')).map((s) => s.title), ['Intro to Secure Coding with PHP']);
    assert.deepEqual((await publicList('?q=hygiene')).map((s) => s.title), ['Password Hygiene Workshop']);
    assert.ok((await publicList('?available=true')).every((s) => !s.full));
  });

  it('signs up a new attendee with a hashed password', async () => {
    const res = await request(app).post('/api/auth/signup')
      .send({ name: 'Talha Test', email: 'talha.test@campus.edu', password: PASSWORD }).expect(201);
    assert.equal(res.body.user.role, 'attendee');
    assert.equal(res.body.user.passwordHash, undefined);
    const stored = await User.findOne({ email: 'talha.test@campus.edu' }).select('+passwordHash').lean();
    assert.match(stored.passwordHash, /^\$2[aby]\$/);   // bcrypt hash, not the plain password
  });

  it('lets an attendee register, see it in My schedule, and cancel the registration', async () => {
    const agent = await signedIn('talha.test@campus.edu');
    await agent.post(`/api/sessions/${ids.prompting}/registrations`).expect(201);
    const mine = (await agent.get('/api/me/registrations').expect(200)).body.sessions;
    assert.deepEqual(mine.map((s) => s.id), [ids.prompting]);
    await agent.delete(`/api/sessions/${ids.prompting}/registrations/me`).expect(204);
    assert.equal((await agent.get('/api/me/registrations')).body.sessions.length, 0);
  });

  it('lets an attendee pick a seat, then move to another free seat', async () => {
    const agent = await signedIn('talha.test@campus.edu');
    const before = (await agent.get(`/api/sessions/${ids.password}/seats`).expect(200)).body;
    const free = Array.from({ length: before.capacity }, (_, i) => i + 1).filter((n) => !before.taken.includes(n));
    const booked = await agent.post(`/api/sessions/${ids.password}/registrations`).send({ seat: free[0] }).expect(201);
    assert.equal(booked.body.seat, free[0]);
    await agent.patch(`/api/sessions/${ids.password}/registrations/me`).send({ seat: free[1] }).expect(200);
    const after = (await agent.get(`/api/sessions/${ids.password}/seats`).expect(200)).body;
    assert.equal(after.mine, free[1]);
    assert.ok(!after.taken.includes(free[0]));
  });

  it('lets an organiser hold seats for guests, which attendees then cannot book', async () => {
    const omar = await signedIn('omar@campus.edu');
    const plan = (await omar.get(`/api/sessions/${ids.cvClinic}/seats`).expect(200)).body;
    const free = Array.from({ length: plan.capacity }, (_, i) => i + 1).filter((n) => !plan.taken.includes(n));
    const held = await omar.put(`/api/sessions/${ids.cvClinic}/reserved`).send({ seats: free.slice(0, 2), note: 'Guest speakers' }).expect(200);
    assert.equal(held.body.session.reserved, 2);
    assert.deepEqual((await request(app).get(`/api/sessions/${ids.cvClinic}/seats`)).body.reserved, free.slice(0, 2));

    const talha = await signedIn('talha.test@campus.edu');
    await talha.post(`/api/sessions/${ids.cvClinic}/registrations`).send({ seat: free[0] }).expect(409);
    const booked = await talha.post(`/api/sessions/${ids.cvClinic}/registrations`).expect(201);   // any free seat
    assert.ok(!free.slice(0, 2).includes(booked.body.seat));
  });

  it('sends an organiser proposal to review, and the chair approves it', async () => {
    const omar = await signedIn('omar@campus.edu');
    const created = await omar.post('/api/sessions').send(newSession()).expect(201);
    assert.equal(created.body.session.status, 'pending');
    assert.ok(!(await publicList()).some((s) => s.id === created.body.session.id));

    const chair = await signedIn('chair@campus.edu');
    const queue = (await chair.get('/api/sessions/pending').expect(200)).body.sessions;
    assert.ok(queue.some((s) => s.id === created.body.session.id));
    await chair.patch(`/api/sessions/${created.body.session.id}/review`).send({ decision: 'approve' }).expect(200);
    assert.ok((await publicList()).some((s) => s.id === created.body.session.id));
  });

  it('lets an organiser edit their own session (successful update)', async () => {
    const omar = await signedIn('omar@campus.edu');
    const res = await omar.put(`/api/sessions/${ids.cvClinic}`)
      .send({ title: 'CV Clinic (updated)', speaker: 'Omar Farooq', track: 'Careers', room: ids.b204, day: 1, start: '14:00', end: '15:30', expected: 20 })
      .expect(200);
    assert.equal(res.body.session.title, 'CV Clinic (updated)');
    assert.equal(res.body.session.end, '15:30');
  });

  it('lets the owner cancel and then delete a session', async () => {
    const sana = await signedIn('sana@campus.edu');
    await sana.patch(`/api/sessions/${ids.mlBudget}`).send({ cancelled: true }).expect(200);
    await sana.delete(`/api/sessions/${ids.mlBudget}`).expect(204);
    await request(app).get(`/api/sessions/${ids.mlBudget}`).expect(404);
  });

  it('returns the summary view', async () => {
    const { body } = await request(app).get('/api/stats').expect(200);
    assert.equal(body.roomUse.length, 3);
    assert.equal(body.tracks.length, 4);
    assert.ok(body.totals.registrations > 200);
  });
});

describe('Unauthorized and invalid operations', () => {
  it('refuses to create a session when signed out (401)', async () => {
    await request(app).post('/api/sessions').send(newSession()).expect(401);
  });

  it('refuses a session proposal from an attendee account (403)', async () => {
    const demo = await signedIn('demo@campus.edu');
    await demo.post('/api/sessions').send(newSession({ start: '08:00', end: '08:45' })).expect(403);
  });

  it("refuses to let an organiser edit or delete another organiser's session (403)", async () => {
    const omar = await signedIn('omar@campus.edu');
    await omar.put(`/api/sessions/${ids.secure}`).send({ title: 'Hijacked title' }).expect(403);
    await omar.delete(`/api/sessions/${ids.secure}`).expect(403);
  });

  it('refuses a review decision from an organiser (403)', async () => {
    const omar = await signedIn('omar@campus.edu');
    await omar.patch(`/api/sessions/${ids.keynote}/review`).send({ decision: 'approve' }).expect(403);
  });

  it('refuses a wrong password (401)', async () => {
    await request(app).post('/api/auth/login').send({ email: 'omar@campus.edu', password: 'wrong-pass-1' }).expect(401);
  });

  it('rejects missing and invalid fields on the server (422)', async () => {
    const omar = await signedIn('omar@campus.edu');
    const res = await omar.post('/api/sessions').send({ title: '   ', track: 'Cooking', day: 3, start: '07:00' }).expect(422);
    for (const f of ['title', 'speaker', 'track', 'day', 'start', 'end', 'room', 'expected']) assert.ok(res.body.fields[f], `missing error for ${f}`);
  });

  it('rejects a room double-booking (409)', async () => {
    const omar = await signedIn('omar@campus.edu');
    await omar.post('/api/sessions').send(newSession({ room: ids.auditorium, start: '09:30', end: '10:30', expected: 20 })).expect(409);
  });

  it('rejects an overlapping booking and a full session (409)', async () => {
    const demo = await signedIn('demo@campus.edu');
    await demo.post(`/api/sessions/${ids.password}/registrations`).expect(409);   // overlaps Accessible Interfaces
    await demo.post(`/api/sessions/${ids.secure}/registrations`).expect(409);     // 16 of 16 seats taken
  });

  it('refuses a seat someone else already holds (409)', async () => {
    await request(app).post('/api/auth/signup').send({ name: 'Seat Thief', email: 'seat.thief@campus.edu', password: PASSWORD }).expect(201);
    const agent = await signedIn('seat.thief@campus.edu');
    const { taken } = (await agent.get(`/api/sessions/${ids.keynote}/seats`).expect(200)).body;
    await agent.post(`/api/sessions/${ids.keynote}/registrations`).send({ seat: taken[0] }).expect(409);
    await agent.post(`/api/sessions/${ids.keynote}/registrations`).send({ seat: 999 }).expect(422);
  });

  it('refuses held-seat changes from an attendee, on a booked seat, or past the last seat (403, 409, 422)', async () => {
    const demo = await signedIn('demo@campus.edu');
    await demo.put(`/api/sessions/${ids.prompting}/reserved`).send({ seats: [1] }).expect(403);
    const sana = await signedIn('sana@campus.edu');
    const { taken } = (await sana.get(`/api/sessions/${ids.prompting}/seats`).expect(200)).body;
    await sana.put(`/api/sessions/${ids.prompting}/reserved`).send({ seats: [taken[0]] }).expect(409);
    await sana.put(`/api/sessions/${ids.prompting}/reserved`).send({ seats: [999] }).expect(422);
  });

  it('rejects a second account with the same email (409)', async () => {
    await request(app).post('/api/auth/signup').send({ name: 'Copy Cat', email: 'demo@campus.edu', password: PASSWORD }).expect(409);
  });

  it('blocks data changes sent from another website (403)', async () => {
    await request(app).post('/api/auth/logout').set('Origin', 'https://evil.example').expect(403);
  });

  it('answers 404 for unknown or malformed session ids', async () => {
    await request(app).get('/api/sessions/64b000000000000000000000').expect(404);
    await request(app).get('/api/sessions/not-an-id').expect(404);
  });
});
