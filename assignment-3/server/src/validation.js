import mongoose from 'mongoose';
import { Room, TRACKS } from './models.js';
import { invalid } from './errors.js';

// Server-side validation. The browser checks too, but nothing it sends is trusted.

const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** "HH:MM" between 08:00 and 18:00 on the 15-minute grid. */
export function validTime(t) {
  if (typeof t !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return false;
  const m = toMinutes(t);
  return m >= 480 && m <= 1080 && m % 15 === 0;
}

export const minutesBetween = (a, b) => toMinutes(b) - toMinutes(a);

/** Checks a proposed or edited session. Returns clean values plus the room document. */
export async function validateSession(body = {}) {
  const errors = {};
  const title = text(body.title);
  const speaker = text(body.speaker);
  const { track, start, end } = body;
  const day = Number(body.day);
  const expected = Number(body.expected);

  if (title.length < 5 || title.length > 80) errors.title = 'Title must be 5 to 80 characters.';
  if (speaker.length < 3 || speaker.length > 50) errors.speaker = 'Speaker must be 3 to 50 characters.';
  if (!TRACKS.includes(track)) errors.track = 'Choose one of the listed tracks.';
  if (![1, 2].includes(day)) errors.day = 'Day must be Day 1 or Day 2.';
  if (!validTime(start)) errors.start = 'Pick a start time between 08:00 and 17:45.';
  if (!validTime(end)) errors.end = 'Pick an end time between 08:15 and 18:00.';
  else if (validTime(start) && end <= start) errors.end = 'End time must be after the start time.';

  const room = mongoose.isValidObjectId(body.room) ? await Room.findById(body.room).lean() : null;
  if (!room) errors.room = 'Choose one of the listed rooms.';

  if (!Number.isInteger(expected) || expected < 1 || expected > 500) {
    errors.expected = 'Expected attendees must be a whole number from 1 to 500.';
  } else if (room && expected > room.capacity) {
    errors.expected = `${room.name} seats ${room.capacity}, but you expect ${expected}. Choose a bigger room.`;
  }

  if (Object.keys(errors).length) throw invalid(errors);
  return { title, speaker, track, room, day, start, end, expected };
}

export function validateSignup(body = {}) {
  const errors = {};
  const name = text(body.name);
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (name.length < 3 || name.length > 60) errors.name = 'Enter your full name (3 to 60 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) errors.email = 'Enter a valid email address.';
  if (password.length < 8 || password.length > 100 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must be 8 to 100 characters with at least one letter and one number.';
  }
  if (Object.keys(errors).length) throw invalid(errors);
  return { name, email, password };
}

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
