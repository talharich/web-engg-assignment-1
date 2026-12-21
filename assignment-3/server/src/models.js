import mongoose from 'mongoose';

// MongoDB collections. Each schema validates its own fields, so bad data is
// rejected by the database layer even if a route forgets a check.

export const TRACKS = ['AI', 'Web', 'Security', 'Careers'];
export const ROLES = ['attendee', 'organiser', 'chair'];
export const STATUSES = ['pending', 'approved', 'rejected'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120, match: EMAIL },
  passwordHash: { type: String, required: true, select: false },   // never returned unless asked for
  role: { type: String, enum: ROLES, default: 'attendee' },
}, { timestamps: true });

const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  capacity: { type: Number, required: true, min: 1, max: 1000 },
});

const sessionSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 5, maxlength: 80 },
  speaker: { type: String, required: true, trim: true, minlength: 3, maxlength: 50 },
  track: { type: String, required: true, enum: TRACKS },
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  day: { type: Number, required: true, enum: [1, 2] },
  start: { type: String, required: true, match: TIME },
  end: {
    type: String, required: true, match: TIME,
    validate: { validator(v) { return v > this.start; }, message: 'End time must be after the start time.' },
  },
  expected: { type: Number, required: true, min: 1, max: 500 },
  status: { type: String, enum: STATUSES, default: 'pending' },
  reviewNote: { type: String, trim: true, maxlength: 200 },
  cancelled: { type: Boolean, default: false },
  // Seats the organiser holds back for guests (speakers, judges, VIPs). Attendees cannot book them.
  reserved: {
    type: [{ type: Number, min: 1, max: 1000 }], default: [],
    validate: { validator: (v) => new Set(v).size === v.length, message: 'A seat can only be held once.' },
  },
  reservedFor: { type: String, trim: true, maxlength: 60 },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
sessionSchema.index({ day: 1, room: 1, start: 1 });
sessionSchema.index({ status: 1, cancelled: 1 });

// One document per seat taken. Seeded guests have only a name and email;
// people who register through the app are also linked to their user account.
const registrationSchema = new mongoose.Schema({
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, lowercase: true, trim: true, match: EMAIL },
  seat: { type: Number, min: 1, max: 1000 },   // seat number in the room, 1 = front left
}, { timestamps: true });
registrationSchema.index({ session: 1, email: 1 }, { unique: true });
// Two people can never hold the same seat, even if they click at the same moment
registrationSchema.index({ session: 1, seat: 1 }, { unique: true, partialFilterExpression: { seat: { $type: 'number' } } });
registrationSchema.index({ email: 1 });

const noticeSchema = new mongoose.Schema({
  message: { type: String, required: true, maxlength: 300 },
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
export const Room = mongoose.model('Room', roomSchema);
export const Session = mongoose.model('Session', sessionSchema);
export const Registration = mongoose.model('Registration', registrationSchema);
export const Notice = mongoose.model('Notice', noticeSchema);

export async function addNotice(message) {
  await Notice.create({ message: message.slice(0, 300) });
}
