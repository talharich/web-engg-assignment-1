import { Router } from 'express';
import mongoose from 'mongoose';
import { Session, Registration, Room, TRACKS, addNotice } from '../models.js';
import { HttpError, invalid } from '../errors.js';
import { requireAuth, requireRole, canManage } from '../auth.js';
import { validateSession, escapeRegex } from '../validation.js';
import { assertNoClash, findSession, listSessions, toJSON, seatLabel, takenSeats, fitSeats, mySeats } from '../scheduling.js';

const router = Router();

/** Only the owner or the chair may change a session. */
function assertCanManage(user, session) {
  if (!canManage(user, session)) {
    throw new HttpError(403, 'Only the organiser who owns this session, or the programme chair, can change it.');
  }
}

// GET /api/sessions  the public programme (approved sessions) with search and filters
//   ?q=text  ?track=AI  ?day=1  ?room=<id>  ?available=true (seats left, not cancelled)
router.get('/', async (req, res) => {
  const { q, track, day, room, available } = req.query;
  const filter = { status: 'approved' };
  if (typeof q === 'string' && q.trim()) {
    const rx = new RegExp(escapeRegex(q.trim().slice(0, 60)), 'i');
    filter.$or = [{ title: rx }, { speaker: rx }];
  }
  if (track) {
    if (!TRACKS.includes(track)) throw invalid({ track: 'Unknown track.' });
    filter.track = track;
  }
  if (day) {
    if (!['1', '2'].includes(day)) throw invalid({ day: 'Day must be 1 or 2.' });
    filter.day = Number(day);
  }
  if (room) {
    if (!mongoose.isValidObjectId(room)) throw invalid({ room: 'Unknown room.' });
    filter.room = room;
  }
  let sessions = await listSessions(filter, req.user);
  if (available === 'true') sessions = sessions.filter((s) => !s.cancelled && !s.full);
  res.json({ sessions, total: sessions.length });
});

// GET /api/sessions/mine  every session the organiser owns, in any status
router.get('/mine', requireRole('organiser', 'chair'), async (req, res) => {
  res.json({ sessions: await listSessions({ owner: req.user._id }, req.user) });
});

// GET /api/sessions/pending  the chair's review queue
router.get('/pending', requireRole('chair'), async (req, res) => {
  res.json({ sessions: await listSessions({ status: 'pending', cancelled: false }, req.user) });
});

// GET /api/sessions/:id
router.get('/:id', async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  res.json({ session: toJSON(s, req.user, s.taken, await mySeats(req.user, [s._id])) });
});

// GET /api/sessions/:id/seats  which seats are taken (no names), and the signed-in user's seat
router.get('/:id/seats', async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  const taken = await takenSeats(s._id);
  const mine = (await mySeats(req.user, [s._id])).get(String(s._id)) ?? null;
  res.json({ capacity: s.room.capacity, room: s.room.name, taken, mine, reserved: s.reserved ?? [], reservedFor: s.reservedFor ?? null });
});

// PUT /api/sessions/:id/reserved  { seats: [numbers], note }  seats held for guests (owner or chair)
// Sends the whole list each time; an empty list releases every held seat.
router.put('/:id/reserved', requireAuth, async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  assertCanManage(req.user, s);
  if (s.cancelled) throw new HttpError(409, 'This session is cancelled.');
  const { seats } = req.body ?? {};
  const note = typeof req.body?.note === 'string' ? req.body.note.replace(/\s+/g, ' ').trim() : '';
  if (!Array.isArray(seats) || seats.length > s.room.capacity) throw invalid({ seats: 'Send the held seats as a list of seat numbers.' });
  const list = [...new Set(seats.map(Number))].sort((a, b) => a - b);
  if (list.some((n) => !Number.isInteger(n) || n < 1 || n > s.room.capacity)) {
    throw invalid({ seats: `Seats run from 1 to ${s.room.capacity} in ${s.room.name}.` });
  }
  if (note.length > 60) throw invalid({ note: 'Keep the note under 60 characters.' });
  const taken = new Set(await takenSeats(s._id));
  const booked = list.filter((n) => taken.has(n));
  if (booked.length) {
    throw new HttpError(409, `Seat ${booked.map((n) => seatLabel(n, s.room.capacity)).join(', ')} is already booked by an attendee.`);
  }
  await Session.updateOne({ _id: s._id }, { reserved: list, reservedFor: list.length ? note || null : null });
  const updated = await findSession(s._id, req.user);
  res.json({
    session: toJSON(updated, req.user),
    message: list.length ? `${list.length} seat${list.length === 1 ? '' : 's'} held${note ? ` for ${note}` : ' for guests'}.` : 'No seats are held now.',
  });
});

// POST /api/sessions  organisers propose (pending review); the chair's own sessions are approved at once
router.post('/', requireRole('organiser', 'chair'), async (req, res) => {
  const v = await validateSession(req.body);
  await assertNoClash(v);
  const status = req.user.role === 'chair' ? 'approved' : 'pending';
  const doc = await Session.create({ ...v, room: v.room._id, status, owner: req.user._id });
  if (status === 'approved') {
    await addNotice(`New session added: "${v.title}" (${v.room.name}, Day ${v.day}, ${v.start} to ${v.end}).`);
  }
  const s = await findSession(doc._id, req.user);
  res.status(201).location(`/api/sessions/${doc._id}`).json({
    session: toJSON(s, req.user),
    message: status === 'approved' ? `"${v.title}" added to the programme.` : `"${v.title}" sent to the programme chair for review.`,
  });
});

// PUT /api/sessions/:id  edit every field (owner or chair)
router.put('/:id', requireAuth, async (req, res) => {
  const old = await findSession(req.params.id, req.user);
  assertCanManage(req.user, old);
  if (old.cancelled) throw new HttpError(409, 'A cancelled session cannot be edited.');
  const v = await validateSession(req.body);
  if (old.taken > v.room.capacity) {
    throw invalid({ room: `${v.room.name} seats ${v.room.capacity} but ${old.taken} people are registered.` });
  }
  await assertNoClash(v, old._id);
  // An organiser who edits a rejected proposal sends it back for review
  const status = old.status === 'rejected' ? 'pending' : old.status;
  const doc = await Session.findById(old._id);
  doc.set({ ...v, room: v.room._id, status, ...(status === 'pending' && { reviewNote: null }) });
  await doc.save();   // runs the schema validators on the whole document
  if (String(old.room._id) !== String(v.room._id)) await fitSeats(old._id, v.room.capacity);
  if (old.status === 'approved') {
    const moved = String(old.room._id) !== String(v.room._id) || old.day !== v.day || old.start !== v.start || old.end !== v.end;
    await addNotice(moved
      ? `"${v.title}" now runs Day ${v.day}, ${v.start} to ${v.end} in ${v.room.name}. ${old.taken} attendee(s) notified.`
      : `"${v.title}" details were updated.`);
  }
  const s = await findSession(old._id, req.user);
  res.json({ session: toJSON(s, req.user), message: `"${v.title}" saved.` });
});

// PATCH /api/sessions/:id  { room } moves the session, { cancelled: true } cancels it (owner or chair)
router.patch('/:id', requireAuth, async (req, res) => {
  const old = await findSession(req.params.id, req.user);
  assertCanManage(req.user, old);
  if (old.cancelled) throw new HttpError(409, 'This session is already cancelled.');

  if (req.body?.cancelled === true) {
    await Session.updateOne({ _id: old._id }, { cancelled: true });
    if (old.status === 'approved') await addNotice(`"${old.title}" was cancelled. ${old.taken} attendee(s) notified.`);
    const s = await findSession(old._id, req.user);
    return res.json({ session: toJSON(s, req.user), message: `"${old.title}" cancelled.` });
  }

  const room = mongoose.isValidObjectId(req.body?.room) ? await Room.findById(req.body.room).lean() : null;
  if (!room) throw invalid({ room: 'Choose one of the listed rooms.' });
  if (String(room._id) === String(old.room._id)) throw new HttpError(409, `"${old.title}" is already in ${room.name}.`);
  if (old.taken > room.capacity) throw new HttpError(409, `${room.name} seats ${room.capacity} but ${old.taken} people are registered.`);
  await assertNoClash({ ...old, room, expected: old.taken }, old._id);
  await Session.updateOne({ _id: old._id }, { room: room._id });
  await fitSeats(old._id, room.capacity);
  if (old.status === 'approved') {
    await addNotice(`"${old.title}" moved from ${old.room.name} to ${room.name}. ${old.taken} attendee(s) notified.`);
  }
  const s = await findSession(old._id, req.user);
  res.json({ session: toJSON(s, req.user), message: `Room changed to ${room.name}.` });
});

// PATCH /api/sessions/:id/review  { decision: "approve" | "reject", note } (chair only)
router.patch('/:id/review', requireRole('chair'), async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  if (s.status !== 'pending' || s.cancelled) throw new HttpError(409, 'Only pending proposals can be reviewed.');
  const { decision } = req.body ?? {};
  const note = typeof req.body?.note === 'string' ? req.body.note.replace(/\s+/g, ' ').trim() : '';
  if (!['approve', 'reject'].includes(decision)) throw invalid({ decision: 'Decision must be approve or reject.' });
  if (decision === 'reject' && (note.length < 5 || note.length > 200)) {
    throw invalid({ note: 'Give the organiser a reason (5 to 200 characters).' });
  }
  if (decision === 'approve') {
    await assertNoClash({ ...s, expected: s.expected }, s._id);   // the slot may have been taken since
    await Session.updateOne({ _id: s._id }, { status: 'approved', reviewNote: note || null });
    await addNotice(`New session added: "${s.title}" (${s.room.name}, Day ${s.day}, ${s.start} to ${s.end}).`);
  } else {
    await Session.updateOne({ _id: s._id }, { status: 'rejected', reviewNote: note });
  }
  const updated = await findSession(s._id, req.user);
  res.json({ session: toJSON(updated, req.user), message: decision === 'approve' ? `"${s.title}" approved and added to the programme.` : `"${s.title}" sent back to the organiser.` });
});

// DELETE /api/sessions/:id  removes the session and its registrations (owner or chair)
router.delete('/:id', requireAuth, async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  assertCanManage(req.user, s);
  await Registration.deleteMany({ session: s._id });
  await Session.deleteOne({ _id: s._id });
  if (s.status === 'approved') await addNotice(`"${s.title}" was removed from the programme.`);
  res.status(204).end();
});

// POST /api/sessions/:id/registrations  sign the current user up for a session
router.post('/:id/registrations', requireAuth, async (req, res) => {
  const s = await findSession(req.params.id, req.user, { allowHidden: false });
  if (s.cancelled) throw new HttpError(409, `"${s.title}" has been cancelled.`);
  const email = req.user.email;
  if (await Registration.exists({ session: s._id, email })) {
    throw new HttpError(409, 'You are already registered for this session.');
  }
  // Overlap: any other live session on the same day this email is booked into
  const myRegs = await Registration.find({ email, session: { $ne: s._id } }).select('session').lean();
  const clash = await Session.findOne({
    _id: { $in: myRegs.map((r) => r.session) }, cancelled: false, status: 'approved',
    day: s.day, start: { $lt: s.end }, end: { $gt: s.start },
  }).lean();
  if (clash) {
    throw new HttpError(409, `You are already booked into "${clash.title}" at ${clash.start} to ${clash.end}. Sessions cannot overlap.`);
  }
  if (s.taken + (s.reserved?.length ?? 0) >= s.room.capacity) throw new HttpError(409, `"${s.title}" is full (${s.room.capacity} seats).`);
  const seat = await pickSeat(s, req.body?.seat);
  try {
    await Registration.create({ session: s._id, user: req.user._id, name: req.user.name, email, seat });
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, 'Someone took that seat a moment ago. Pick another one.');
    throw err;
  }
  const label = seatLabel(seat, s.room.capacity);
  res.status(201).json({ seat, seatLabel: label, message: `You are booked into "${s.title}", seat ${label}.` });
});

/** Checks a requested seat, or picks the lowest free one when none was asked for. Held seats count as taken. */
async function pickSeat(s, requested, ownSeat) {
  const held = new Set(s.reserved ?? []);
  const taken = new Set([...(await takenSeats(s._id)).filter((n) => n !== ownSeat), ...held]);
  if (requested === undefined || requested === null) {
    let n = 1;
    while (taken.has(n)) n++;
    return n;
  }
  const seat = Number(requested);
  if (!Number.isInteger(seat) || seat < 1 || seat > s.room.capacity) {
    throw invalid({ seat: `Pick a seat from 1 to ${s.room.capacity}.` });
  }
  if (held.has(seat)) throw new HttpError(409, `Seat ${seatLabel(seat, s.room.capacity)} is held for guests. Pick another one.`);
  if (taken.has(seat)) throw new HttpError(409, `Seat ${seatLabel(seat, s.room.capacity)} is taken. Pick another one.`);
  return seat;
}

// PATCH /api/sessions/:id/registrations/me  { seat }  move to a different seat
router.patch('/:id/registrations/me', requireAuth, async (req, res) => {
  const s = await findSession(req.params.id, req.user, { allowHidden: false });
  if (s.cancelled) throw new HttpError(409, `"${s.title}" has been cancelled.`);
  const mine = await Registration.findOne({ session: s._id, email: req.user.email });
  if (!mine) throw new HttpError(404, 'You are not registered for that session.');
  if (req.body?.seat === undefined) throw invalid({ seat: 'Pick a seat.' });
  const seat = await pickSeat(s, req.body.seat, mine.seat);
  mine.seat = seat;
  try {
    await mine.save();
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, 'Someone took that seat a moment ago. Pick another one.');
    throw err;
  }
  const label = seatLabel(seat, s.room.capacity);
  res.json({ seat, seatLabel: label, message: `You moved to seat ${label}.` });
});

// DELETE /api/sessions/:id/registrations/me  cancel my own registration
router.delete('/:id/registrations/me', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'That session does not exist.');
  const { deletedCount } = await Registration.deleteOne({ session: req.params.id, email: req.user.email });
  if (!deletedCount) throw new HttpError(404, 'You are not registered for that session.');
  res.status(204).end();
});

// GET /api/sessions/:id/registrations  attendee list (owner or chair)
router.get('/:id/registrations', requireAuth, async (req, res) => {
  const s = await findSession(req.params.id, req.user);
  assertCanManage(req.user, s);
  const regs = await Registration.find({ session: s._id }).sort({ seat: 1, createdAt: 1 }).select('name email seat createdAt').lean();
  res.json({
    registrations: regs.map((r) => ({
      name: r.name, email: r.email, seat: r.seat ? seatLabel(r.seat, s.room.capacity) : null, registeredAt: r.createdAt,
    })),
  });
});

export default router;
