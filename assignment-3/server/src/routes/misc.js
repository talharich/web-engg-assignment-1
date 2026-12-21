import { Router } from 'express';
import { Room, Session, Registration, Notice, User, TRACKS } from '../models.js';
import { requireAuth, requireRole, publicUser } from '../auth.js';
import { listSessions, seatCounts } from '../scheduling.js';
import { minutesBetween } from '../validation.js';

const router = Router();

// GET /api/rooms
router.get('/rooms', async (req, res) => {
  const rooms = await Room.find().sort({ capacity: -1 }).lean();
  res.json({ rooms: rooms.map((r) => ({ id: String(r._id), name: r.name, capacity: r.capacity })), tracks: TRACKS });
});

// GET /api/notices  latest change notifications
router.get('/notices', async (req, res) => {
  const notices = await Notice.find().sort({ createdAt: -1, _id: -1 }).limit(15).lean();
  res.json({ notices: notices.map((n) => ({ id: String(n._id), message: n.message, at: n.createdAt })) });
});

// GET /api/me/registrations  the signed-in user's personal schedule
router.get('/me/registrations', requireAuth, async (req, res) => {
  const regs = await Registration.find({ email: req.user.email }).select('session').lean();
  const sessions = await listSessions({ _id: { $in: regs.map((r) => r.session) }, status: 'approved' }, req.user);
  res.json({ sessions });
});

// GET /api/users  everyone with an account (chair only)
router.get('/users', requireRole('chair'), async (req, res) => {
  const users = await User.find().sort({ role: 1, name: 1 }).lean();
  res.json({ users: users.map(publicUser) });
});

// GET /api/stats  summary view: room use per day, seats per track, fullest sessions
router.get('/stats', async (req, res) => {
  const live = { status: 'approved', cancelled: false };
  const [rooms, sessions, pending, cancelled] = await Promise.all([
    Room.find().sort({ capacity: -1 }).lean(),
    Session.find(live).lean(),
    Session.countDocuments({ status: 'pending', cancelled: false }),
    Session.countDocuments({ status: 'approved', cancelled: true }),
  ]);
  const counts = await seatCounts(sessions.map((s) => s._id));
  const DAY_MINUTES = 600;   // 08:00 to 18:00

  const roomUse = rooms.map((r) => ({
    room: r.name,
    capacity: r.capacity,
    days: [1, 2].map((day) => {
      const here = sessions.filter((s) => String(s.room) === String(r._id) && s.day === day);
      const booked = here.reduce((sum, s) => sum + minutesBetween(s.start, s.end), 0);
      return { day, sessions: here.length, bookedMinutes: booked, percent: Math.round((booked / DAY_MINUTES) * 100) };
    }),
  }));

  const capacityOf = (s) => rooms.find((r) => String(r._id) === String(s.room))?.capacity ?? 0;
  const tracks = TRACKS.map((track) => {
    const here = sessions.filter((s) => s.track === track);
    const seats = here.reduce((sum, s) => sum + capacityOf(s), 0);
    const taken = here.reduce((sum, s) => sum + (counts.get(String(s._id)) ?? 0), 0);
    return { track, sessions: here.length, seats, taken, percent: seats ? Math.round((taken / seats) * 100) : 0 };
  });

  const fullest = sessions
    .map((s) => ({ id: String(s._id), title: s.title, taken: counts.get(String(s._id)) ?? 0, capacity: capacityOf(s) }))
    .map((s) => ({ ...s, percent: s.capacity ? Math.round((s.taken / s.capacity) * 100) : 0 }))
    .sort((a, b) => b.percent - a.percent || b.taken - a.taken)
    .slice(0, 5);

  const totalTaken = [...counts.values()].reduce((a, b) => a + b, 0);
  res.json({
    totals: { sessions: sessions.length, registrations: totalTaken, pending, cancelled, rooms: rooms.length },
    roomUse, tracks, fullest,
  });
});

export default router;
