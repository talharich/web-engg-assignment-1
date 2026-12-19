-- Campus Conference Scheduler: SQLite schema (Assignment 2)
-- Run through database/seed.php, which also inserts the sample data.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS notices;
DROP TABLE IF EXISTS registrations;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS users;

-- Organisers who can sign in, propose sessions and manage the ones they own
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE,
  display_name  TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE rooms (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT    NOT NULL UNIQUE,
  capacity INTEGER NOT NULL CHECK (capacity > 0)
);

-- A talk in the programme. owner_id is the organiser who proposed it.
CREATE TABLE sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT    NOT NULL CHECK (length(title) BETWEEN 5 AND 80),
  speaker    TEXT    NOT NULL CHECK (length(speaker) BETWEEN 3 AND 50),
  track      TEXT    NOT NULL CHECK (track IN ('AI', 'Web', 'Security', 'Careers')),
  room_id    INTEGER NOT NULL REFERENCES rooms(id),
  day        INTEGER NOT NULL CHECK (day IN (1, 2)),
  start_time TEXT    NOT NULL,             -- "HH:MM", 24-hour
  end_time   TEXT    NOT NULL CHECK (end_time > start_time),
  expected   INTEGER NOT NULL CHECK (expected BETWEEN 1 AND 500),
  cancelled  INTEGER NOT NULL DEFAULT 0 CHECK (cancelled IN (0, 1)),
  owner_id   INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sessions_slot ON sessions (day, room_id, start_time);

-- Attendees signed up for a session. One email can register once per session.
CREATE TABLE registrations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, email)
);
CREATE INDEX idx_registrations_email ON registrations (email);

-- Change notifications shown in the feed
CREATE TABLE notices (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  message    TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
