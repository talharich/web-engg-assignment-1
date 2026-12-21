import mongoose from 'mongoose';
import { Session, Registration, Room } from './models.js';
import { HttpError } from './errors.js';
import { canManage } from './auth.js';

// Sessions that hold a slot: anything not cancelled and not rejected.
const HOLDS_SLOT = { cancelled: false, status: { $in: ['pending', 'approved'] } };

const overlapping = (s) => ({ day: s.day, start: { $lt: s.end }, end: { $gt: s.start } });

/** Rejects a slot that double-books the room or the speaker. ignoreId skips the session being edited. */
export async function assertNoClash(s, ignoreId) {
  const notSelf = ignoreId ? { _id: { $ne: ignoreId } } : {};
  const roomClash = await Session.findOne({ ...HOLDS_SLOT, ...notSelf, ...overlapping(s), room: s.room._id }).lean();
  if (roomClash) {
    const free = await freeRooms(s, ignoreId);
    const hint = free.length ? ` Free at that time: ${free.join(', ')}.` : ' No room is free at that time.';
    throw new HttpError(409, `${s.room.name} is taken ${roomClash.start} to ${roomClash.end} by "${roomClash.title}".${hint}`);
  }
  const speakerRx = new RegExp(`^${s.speaker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const speakerClash = await Session.findOne({ ...HOLDS_SLOT, ...notSelf, ...overlapping(s), speaker: speakerRx }).lean();
  if (speakerClash) {
    throw new HttpError(409, `${s.speaker} already speaks ${speakerClash.start} to ${speakerClash.end} in "${speakerClash.title}".`);
  }
}

/** Rooms that are big enough and empty for the slot. */
export async function freeRooms(s, ignoreId) {
  const notSelf = ignoreId ? { _id: { $ne: ignoreId } } : {};
  const busy = await Session.distinct('room', { ...HOLDS_SLOT, ...notSelf, ...overlapping(s) });
  const busyIds = busy.map(String);
  const rooms = await Room.find({ capacity: { $gte: s.expected ?? 1 } }).sort({ capacity: 1 }).lean();
  return rooms.filter((r) => !busyIds.includes(String(r._id))).map((r) => r.name);
}

/** Seats taken per session id, in one aggregation. */
export async function seatCounts(ids) {
  if (!ids.length) return new Map();
  const rows = await Registration.aggregate([
    { $match: { session: { $in: ids.map((id) => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: '$session', taken: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.taken]));
}

/** Loads a session with its room and owner, or 404. Hidden (pending/rejected) ones only for owner or chair. */
export async function findSession(id, user, { allowHidden = true } = {}) {
  const s = mongoose.isValidObjectId(id)
    ? await Session.findById(id).populate('room', 'name capacity').populate('owner', 'name').lean()
    : null;
  if (!s || (s.status !== 'approved' && !(allowHidden && canManage(user, s)))) {
    throw new HttpError(404, 'That session does not exist (it may have been deleted).');
  }
  s.taken = (await seatCounts([s._id])).get(String(s._id)) ?? 0;
  return s;
}

/**
 * Seat numbers become labels like "C4": rows of 4 (up to 16 seats), 6 (up to 30) or 12, front row A.
 * The React seat map uses the same rule (client/src/seats.js).
 */
export function seatLabel(n, capacity) {
  const cols = capacity <= 16 ? 4 : capacity <= 30 ? 6 : 12;
  return `${String.fromCharCode(65 + Math.floor((n - 1) / cols))}${((n - 1) % cols) + 1}`;
}

/** Seat numbers already taken in a session. */
export async function takenSeats(sessionId) {
  return (await Registration.find({ session: sessionId, seat: { $type: 'number' } }).select('seat').lean()).map((r) => r.seat);
}

/**
 * After a move to a smaller room, people sitting beyond the last seat get the lowest free seats.
 * Held seats past the last seat are dropped, and if the room is tight, attendees come before held seats.
 */
export async function fitSeats(sessionId, capacity) {
  const regs = await Registration.find({ session: sessionId }).sort({ seat: 1, createdAt: 1 }).lean();
  const session = await Session.findById(sessionId).select('reserved').lean();
  const used = new Set(regs.filter((r) => r.seat && r.seat <= capacity).map((r) => r.seat));
  const held = (session?.reserved ?? []).filter((n) => n <= capacity && !used.has(n));
  const blocked = new Set([...used, ...held]);
  let next = 1;
  for (const r of regs.filter((x) => !x.seat || x.seat > capacity)) {
    while (blocked.has(next)) next++;
    const seat = next <= capacity ? next : held.pop();   // no free seat left: give up a held one
    await Registration.updateOne({ _id: r._id }, { seat });
    blocked.add(seat);
  }
  if (session && held.length !== session.reserved.length) await Session.updateOne({ _id: sessionId }, { reserved: held });
}

/** Map of session id to the signed-in user's seat, for the sessions given. */
export async function mySeats(user, ids) {
  if (!user || !ids.length) return new Map();
  const mine = await Registration.find({ session: { $in: ids }, email: user.email }).select('session seat').lean();
  return new Map(mine.map((r) => [String(r.session), r.seat ?? null]));
}

/** The JSON shape the React client uses. */
export function toJSON(s, user, taken = s.taken ?? 0, myRegs = new Map()) {
  return {
    id: String(s._id),
    title: s.title,
    speaker: s.speaker,
    track: s.track,
    room: s.room ? { id: String(s.room._id), name: s.room.name, capacity: s.room.capacity } : null,
    day: s.day,
    start: s.start,
    end: s.end,
    expected: s.expected,
    status: s.status,
    reviewNote: s.reviewNote ?? null,
    cancelled: s.cancelled,
    owner: s.owner ? { id: String(s.owner._id), name: s.owner.name } : null,
    taken,
    reserved: s.reserved?.length ?? 0,
    reservedFor: s.reservedFor ?? null,
    full: s.room ? taken + (s.reserved?.length ?? 0) >= s.room.capacity : false,
    mine: !!user && String(s.owner?._id) === String(user._id),
    canManage: canManage(user, s),
    registered: myRegs.has(String(s._id)),
    mySeat: myRegs.get(String(s._id)) ?? null,
    mySeatLabel: myRegs.get(String(s._id)) && s.room ? seatLabel(myRegs.get(String(s._id)), s.room.capacity) : null,
    updatedAt: s.updatedAt,
  };
}

/** Lists sessions matching a Mongo filter, with seat counts and per-user flags. */
export async function listSessions(filter, user) {
  const rows = await Session.find(filter)
    .populate('room', 'name capacity').populate('owner', 'name')
    .sort({ day: 1, start: 1, title: 1 }).lean();
  const counts = await seatCounts(rows.map((r) => r._id));
  const myRegs = await mySeats(user, rows.map((r) => r._id));
  return rows.map((r) => toJSON(r, user, counts.get(String(r._id)) ?? 0, myRegs));
}
