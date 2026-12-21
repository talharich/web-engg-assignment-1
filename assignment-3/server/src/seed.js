import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { User, Room, Session, Registration, Notice } from './models.js';
import { hashPassword } from './auth.js';

/*
 * Wipes the database and loads the demo data: the same 8 sessions as
 * Assignments 1 and 2, three rooms, guest registrations, one pending proposal,
 * and one account per role. Run with:  npm run seed
 * Demo account passwords come from SEED_PASSWORD in server/.env.
 */

const ROOMS = [['Auditorium', 120], ['Room B204', 30], ['Lab C12', 16]];

// [title, speaker, track, room, day, start, end, expected, owner, guests, email tag]
const SESSIONS = [
  ['Keynote: Building the Campus Web', 'Dr. Ayesha Khan', 'Web', 'Auditorium', 1, '09:00', '10:00', 100, 'chair', 80, 'k'],
  ['Prompting Responsibly in Class Projects', 'Bilal Ahmed', 'AI', 'Room B204', 1, '10:30', '11:30', 25, 'sana', 12, 'p'],
  ['Intro to Secure Coding with PHP', 'Sana Malik', 'Security', 'Lab C12', 1, '10:30', '12:00', 16, 'sana', 16, 's'],
  ['CV Clinic for Fresh Graduates', 'Omar Farooq', 'Careers', 'Room B204', 1, '14:00', '15:00', 20, 'omar', 8, 'c'],
  ['Accessible Interfaces in Practice', 'Hira Sheikh', 'Web', 'Auditorium', 2, '09:30', '10:30', 60, 'chair', 30, 'a'],
  ['Machine Learning on a Student Budget', 'Usman Tariq', 'AI', 'Lab C12', 2, '11:00', '12:00', 16, 'sana', 10, 'm'],
  ['Panel: From Internship to Offer', 'Career Office Panel', 'Careers', 'Auditorium', 2, '13:00', '14:00', 80, 'omar', 45, 'o'],
  ['Password Hygiene Workshop', 'Zainab Raza', 'Security', 'Room B204', 2, '10:00', '11:00', 25, 'omar', 20, 'h'],
];

/** Spreads n guests over a room like a real audience: fuller at the front, same result every run. */
function scatterSeats(capacity, n, salt, skip = []) {
  let x = salt * 9301 + 49297;
  const rand = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  return Array.from({ length: capacity }, (_, i) => i + 1)
    .filter((seat) => !skip.includes(seat))
    .map((seat) => ({ seat, score: rand() + (seat / capacity) * 0.8 }))   // lower score = earlier pick
    .sort((a, b) => a.score - b.score)
    .slice(0, n)
    .map((p) => p.seat);
}

export async function seedDatabase(password) {
  if (!password || password.length < 8) throw new Error('SEED_PASSWORD must be at least 8 characters.');
  await Promise.all([User, Room, Session, Registration, Notice].map((m) => m.deleteMany({})));
  await Promise.all([User, Room, Session, Registration, Notice].map((m) => m.syncIndexes()));

  const hash = await hashPassword(password);
  const people = {
    chair: { name: 'Dr. Ayesha Khan', email: 'chair@campus.edu', role: 'chair' },
    omar: { name: 'Omar Farooq', email: 'omar@campus.edu', role: 'organiser' },
    sana: { name: 'Sana Malik', email: 'sana@campus.edu', role: 'organiser' },
    demo: { name: 'Demo Student', email: 'demo@campus.edu', role: 'attendee' },
  };
  const users = {};
  for (const [key, u] of Object.entries(people)) users[key] = await User.create({ ...u, passwordHash: hash });

  const rooms = {};
  for (const [name, capacity] of ROOMS) rooms[name] = await Room.create({ name, capacity });

  const sessions = [];
  for (const [title, speaker, track, room, day, start, end, expected, owner, guests, tag] of SESSIONS) {
    // The keynote holds the middle of the front row (A5 to A8) for guest speakers
    const held = tag === 'k' ? [5, 6, 7, 8] : [];
    const s = await Session.create({
      title, speaker, track, room: rooms[room]._id, day, start, end, expected, status: 'approved', owner: users[owner]._id,
      reserved: held, reservedFor: held.length ? 'Guest speakers' : undefined,
    });
    sessions.push(s);
    const seats = scatterSeats(rooms[room].capacity, guests, tag.charCodeAt(0), tag === 'a' ? [31] : held);
    await Registration.insertMany(seats.map((seat, i) => ({
      session: s._id, name: `Guest ${i + 1}`, email: `${tag}${i + 1}@campus.edu`, seat,
    })));
  }
  // Demo attendee is booked into "Accessible Interfaces" (Day 2, 09:30), used in the overlap test
  await Registration.create({ session: sessions[4]._id, user: users.demo._id, name: users.demo.name, email: users.demo.email, seat: 31 });

  // One proposal waiting for the chair, to show the review workflow
  await Session.create({
    title: 'Docker for Student Projects', speaker: 'Hamza Iqbal', track: 'Web', room: rooms['Lab C12']._id,
    day: 2, start: '14:00', end: '15:00', expected: 16, status: 'pending', owner: users.omar._id,
  });

  await Notice.create({ message: 'Programme published. Registered attendees are notified here when a session moves or is cancelled.' });
  return { users, rooms, sessions };
}

// Run from the command line: npm run seed
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { config } = await import('./config.js');
  const password = process.env.SEED_PASSWORD;
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
    process.stdout.write('Seeding demo data... ');
    await seedDatabase(password);
    console.log('done.');
    console.log('Demo accounts (password is SEED_PASSWORD from server/.env):');
    console.log('  chair@campus.edu   programme chair');
    console.log('  omar@campus.edu    organiser');
    console.log('  sana@campus.edu    organiser');
    console.log('  demo@campus.edu    attendee');
  } catch (err) {
    console.error(`\nSeeding failed. ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
