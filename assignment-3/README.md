# Campus Conference Scheduler, Assignment 3 (MERN)

**CS344 Web Engineering, Assignment 3.** Assigned idea **#32, Campus Conference Scheduler**. Session proposals, track and room capacity, schedule conflict detection, attendee registration and change notifications.

Individual rule or data variant from the instructor. _[write yours here]_

This is the same application as Assignments 1 and 2, rebuilt with React, Express and MongoDB. The user problem, sample data and visual design carry over. New in this stage are user accounts with three roles, a review workflow for proposals, personal schedules and a summary view.

**Live app:** https://assignment-3-production-56b019ef.up.railway.app/ (demo logins below, password `campus-demo-2026` on the live site)

| Stage | Where | Stack |
|---|---|---|
| Assignment 1 | [`assignment-1/`](../assignment-1/) | HTML, CSS, vanilla JavaScript ([live](https://talharich.github.io/web-engg-assignment-1/assignment-1/)) |
| Assignment 2 | [`assignment-2/`](../assignment-2/) | PHP, PDO, SQLite, Fetch ([live](https://assignment-2-production-35dd0d5b.up.railway.app/)) |
| Assignment 3 | `assignment-3/` (this folder) | React, Express, MongoDB, Node.js |

## What it does

- **Timeline.** One day at a time, with start times running down a spine and breaks labelled. Sessions that start together sit side by side (three or more wrap into rows of three), so you can see what you would have to choose between.
- **Timetable.** A toggle switches to rooms as columns and time running down, like the board outside a lecture hall. Organisers can click an empty half hour on it to propose a session in that room and time.
- **A pattern for every session.** Each session card carries a crop of a Persian carpet pattern (Herati, Mina Khani or Islimi), drawn as line art in the track's colour. It is picked from the session id, so a session always keeps the same pattern and it appears again on the session page. The patterns are drawn by the scripts in `client/scripts/patterns`, not copied from photos.
- **Search and filters.** The filters read as a sentence ("Showing every track in every room, with free seats only") plus a search box for titles and speakers. Filtering runs on the server. Filters, the chosen view and day are remembered in localStorage, the only thing the app keeps in the browser.
- **Seat map (new feature).** Every session page shows its room as a small theatre, with a curtained stage, rows of chairs, a carpeted aisle, and the auditorium curving around the stage. The booking panel is a ticket stub that shows the seat you picked. Attendees pick a free seat and book it, or move to another seat later. Rows are lettered and seats numbered, so a seat reads like C4. Arrow keys move between seats. The server stops two people from taking the same seat.
- **Seats held for guests (new feature).** The organiser or the chair can hold seats (for speakers, judges, VIPs) with a short note like "Guest speakers". Attendees cannot book held seats, and they count towards the session being full. The demo data holds the middle of the keynote's front row.
- **Tickets (new feature).** My schedule shows each booking as an engraved admission ticket with the seat on it, and one button adds them all to your calendar (.ics). The engraved patterns are generated from spirograph and sine curves and take the colour of the track.
- **Session page** with the time, room, speaker, seats, the seat map and Add to calendar. The organiser and the chair also see the attendee list with seats and can download it as a CSV.
- **Accounts and roles.** Visitors can browse. Attendees create their own account and book seats. Organisers propose sessions and manage the ones they own. The programme chair manages every session and reviews proposals.
- **Proposal review (new feature).** An organiser's proposal waits in the chair's review queue and is only visible to the two of them. The chair approves it, which runs the clash checks again, or sends it back with a note. The organiser edits it and it goes back into the queue.
- **Summary view.** A plain-language overview, each room's day drawn as a strip from 08:00 to 18:00, seats taken per track, and the sessions closest to full.
- **Clash and capacity rules from Assignments 1 and 2**, now enforced by the API. No room or speaker double-booking, no booking over room capacity, no overlapping registrations, no duplicates.
- **Change notifications** whenever an approved session is added, moved, edited, cancelled or removed, plus a short confirmation after every action you take.

## Run it locally (Windows)

You need **Node.js 22 LTS or newer** ([nodejs.org](https://nodejs.org)) and **MongoDB**. Pick one of these.

- **MongoDB Community Server** from [mongodb.com/try/download/community](https://www.mongodb.com/try/download/community). Keep "Install MongoD as a Service" ticked and it runs in the background on `mongodb://127.0.0.1:27017`.
- **MongoDB Atlas** free cluster. Create a database user, allow your IP address, then copy the connection string into `MONGODB_URI` below.

### 1. Server (first terminal)

```bash
cd assignment-3/server
cp .env.example .env
npm install
```

Open `server/.env` and set the values.
- `JWT_SECRET` must be a long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and paste it in.
- `SEED_PASSWORD` is the password every demo account gets, at least 8 characters.
- Change `MONGODB_URI` only if you use Atlas.

Then load the demo data and start the API.

```bash
npm run seed
npm run dev
```

It prints `API ready on http://localhost:4000/api (MongoDB connected)`.

In PowerShell use `Copy-Item .env.example .env` instead of `cp`.

### 2. Client (second terminal)

```bash
cd assignment-3/client
npm install
npm run dev
```

Open http://localhost:5173.

### Demo accounts

All of them use the `SEED_PASSWORD` you chose. Run `npm run seed` again at any time to reset the data.

| Email | Role | Owns |
|---|---|---|
| `chair@campus.edu` | Programme chair | Keynote, Accessible Interfaces |
| `omar@campus.edu` | Organiser | CV Clinic, Internship Panel, Password Hygiene, and the pending "Docker for Student Projects" proposal |
| `sana@campus.edu` | Organiser | Prompting Responsibly, Secure Coding, Machine Learning |
| `demo@campus.edu` | Attendee | Booked into Accessible Interfaces |

### One-address mode (like production)

```bash
cd assignment-3/client && npm run build
cd ../server && npm start
```

Express then serves the built React app and the API together on http://localhost:4000.

## Tests

The tests send real HTTP requests to the Express app and use a separate MongoDB database (`MONGODB_URI_TEST`), which they wipe and fill with demo data first. MongoDB must be running.

```bash
cd assignment-3/server
npm test
```

Each line is one test. A tick means it passed and a cross means it failed. The number in brackets is how long it took. The summary at the end counts tests, passes and failures. All 23 should pass.

| Group | What is checked |
|---|---|
| Normal operations | List and hide pending sessions. Filter and search. Sign up with a hashed password. Register, see My schedule, leave. Pick a seat and move to another. Organiser holds seats that attendees then cannot book. Organiser proposal goes to review and the chair approves it. Organiser edits own session (successful update). Owner cancels then deletes. Summary view |
| Unauthorized and invalid | Create while signed out (401). Attendee proposes (403). Organiser edits or deletes another organiser's session (403). Organiser tries to review (403). Wrong password (401). Missing and invalid fields (422). Room double-booking (409). Overlapping and full bookings (409). Taking someone else's seat (409) or a seat outside the room (422). Attendee holding seats (403), holding a booked seat (409) or a seat outside the room (422). Duplicate account email (409). Request from another website (403). Unknown and malformed ids (404) |

## Project structure

```
assignment-3/
  server/
    .env.example         template for the secrets (the real .env is git-ignored)
    API.md               REST API reference
    src/
      server.js          connects to MongoDB and starts listening
      app.js             Express app, security headers, routes, serves the React build
      config.js          reads environment variables
      models.js          Mongoose schemas (users, rooms, sessions, registrations, notices)
      auth.js            password hashing, JWT cookie, role and ownership checks, Origin check
      validation.js      server-side validation
      scheduling.js      clash checks, seat counts, response shape
      routes/            auth.js, sessions.js, misc.js (rooms, notices, stats, my schedule)
      seed.js            demo data (also loaded on first start when SEED_ON_EMPTY=true)
    tests/api.test.js    node:test + supertest
  Dockerfile             builds the client, then runs the server, which serves it
  client/
    public/patterns/     the carpet patterns as SVG files
    scripts/patterns/    the Python scripts that draw them
    src/
      main.jsx           routes and role guards
      api.js             fetch wrapper
      auth.jsx           signed-in user context
      hooks.js           useApi, useStoredState, useDebounced, times
      calendar.js        .ics calendar and .csv attendee files, built in the browser
      seats.js           seat numbers to labels like C4
      guilloche.js       the engraved ticket patterns (spirograph and sine curves)
      components/        RunningOrder, Board, SeatMap, Ticket, Ornament, Select, SessionCard, SessionForm,
                         SessionActions, ConfirmDialog, Toast, Layout, ui
      pages/             Programme, Session, SessionEditor, MySessions, Schedule, Review, Summary, Login, Signup
      styles.css         the Assignment 1 theme plus new pages
```

## REST API

Full reference in [server/API.md](server/API.md), with every route, who may call it, request bodies and status codes.

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout` | anyone |
| GET | `/api/auth/me` | anyone |
| GET | `/api/sessions` with `q`, `track`, `day`, `room`, `available` | anyone |
| GET | `/api/sessions/mine` | organiser, chair |
| GET | `/api/sessions/pending` | chair |
| GET | `/api/sessions/:id` | anyone (hidden proposals only for owner or chair) |
| POST | `/api/sessions` | organiser, chair |
| PUT, PATCH, DELETE | `/api/sessions/:id` | owner or chair |
| PATCH | `/api/sessions/:id/review` | chair |
| GET | `/api/sessions/:id/seats` | anyone (seat numbers only) |
| POST, PATCH, DELETE | `/api/sessions/:id/registrations`, `.../registrations/me` | signed in |
| GET | `/api/me/registrations`, `/api/rooms`, `/api/notices`, `/api/stats` | as listed in API.md |

## From the PHP data model to MongoDB

| Assignment 2 (SQLite table) | Assignment 3 (MongoDB collection) | What changed |
|---|---|---|
| `users` (username, display_name, password_hash) | `users` (name, email, passwordHash, role) | Sign in by email. New `role` field (attendee, organiser, chair). Attendees can sign up |
| `rooms` (name, capacity) | `rooms` (name, capacity) | Same fields. `id` becomes an ObjectId |
| `sessions` (room_id, owner_id, start_time, end_time, cancelled ...) | `sessions` (room, owner, start, end, cancelled, status, reviewNote, timestamps) | Foreign keys become ObjectId references with `populate()`. New `status` and `reviewNote` for the review workflow. SQL CHECK constraints become Mongoose validators |
| `registrations` (session_id, name, email, UNIQUE(session_id, email)) | `registrations` (session, user, name, email, seat) with unique indexes on session and email, and on session and seat | Optional `user` reference for people who book through their account. New `seat` number for the seat map |
| `notices` (message, created_at) | `notices` (message, createdAt) | Same, with automatic timestamps |
| Seat counts with a correlated `COUNT(*)` subquery | One `aggregate` with `$match` and `$group` per list | Computed per request, never stored, so they cannot drift |
| `ON DELETE CASCADE` | `Registration.deleteMany` before deleting a session | Done in the route because MongoDB has no cascades |

Registrations stay a separate collection instead of an array inside each session. A session can have 120 attendees, the unique index on session and email blocks double booking even when two requests arrive together, and "my schedule" is a simple query by email.

## Security and validation

- **Passwords** are hashed with bcrypt (cost 12) and never returned by the API.
- **Login token** is a JWT (8 hours) in an httpOnly, SameSite=Lax cookie, Secure in production. JavaScript in the page cannot read it, so nothing sensitive is kept in localStorage.
- **Role and ownership checks** on every protected route (`requireRole`, `canManage`). The React route guards only hide pages; the API is what enforces the rules.
- **CSRF.** SameSite cookies plus an Origin check that rejects changes sent from any other website.
- **Server-side validation** in `validation.js` before anything is saved, and again in the Mongoose schemas.
- **Output encoding.** React escapes all text it renders, and the code never uses `dangerouslySetInnerHTML`.
- **Search input** is escaped before it becomes a regular expression, so it cannot be used for slow-regex attacks.
- **Helmet** sets the security headers including a Content-Security-Policy. Sign-in is rate limited to 10 attempts per 15 minutes.
- **Secrets** (`MONGODB_URI`, `JWT_SECRET`, `SEED_PASSWORD`) live only in `server/.env`, which is git-ignored. `.env.example` has placeholders only.
- **Errors.** Unexpected errors are logged on the server, and the browser only gets a generic message.

## Screenshots

_Take these after `npm run seed`, with the app open at http://localhost:5173, and save them in `assignment-3/screenshots/` with these names._

| File | What to show |
|---|---|
| `programme_chair.png` | The running order signed in as the chair, with Move, Edit and Cancel on sessions |
| `timetable.png` | The Room board view for Day 1 |
| `seat_map.png` | The seat map on a session page with a seat picked |
| `session_page.png` | A session page signed in as its organiser, with the attendee list |
| `programme_mobile.png` | Programme on a phone width (F12, then Ctrl+Shift+M) |
| `review_queue.png` | Review queue with the Docker proposal, and the reject dialog with a note |
| `my_sessions.png` | Omar's My sessions showing an "Awaiting review" or "Rejected" proposal with the chair's note |
| `schedule.png` | An attendee's tickets after booking seats |
| `summary.png` | The summary page |
| `form_errors.png` | The propose form with server field errors (title of 5 spaces, Lab C12, 40 expected) |
| `tests.png` | `npm test` passing in the terminal |

![Programme as chair](screenshots/programme_chair.png)
![Timetable](screenshots/timetable.png)
![Review queue](screenshots/review_queue.png)
![Summary](screenshots/summary.png)
![Tests passing](screenshots/tests.png)

## Deployment

Live at https://assignment-3-production-56b019ef.up.railway.app/ on Railway, next to a Railway MongoDB.

- The service builds from `assignment-3/Dockerfile`. The first stage builds the React client, the second installs the server and copies the built client in, so one container serves both the API and the app.
- Railway's settings for the service: root directory `assignment-3`, health check `/api/rooms`, and it redeploys only when files under `assignment-3/` change on `main`.
- Environment variables: `MONGODB_URI` (the MongoDB service's address plus `/campus_scheduler?authSource=admin`), `JWT_SECRET`, `SEED_PASSWORD`, `CLIENT_ORIGIN` (the app's own https address), `NODE_ENV=production` and `SEED_ON_EMPTY=true`, which loads the demo data the first time the database is empty and never again.
- On the free plan the service sleeps when idle, so the first visit after a quiet spell takes a few seconds. The free plan's database disk is 500 MB, so MongoDB is started with `--setParameter indexBuildMinAvailableDiskSpaceMB=50` (its default asks for 500 MB free before building an index).

## AI assistance and attribution

- AI use. _[Describe honestly, for example "I used Claude (Anthropic) to help build the Express API, the React client, the tests and this README. I reviewed, ran and tested the code and can explain every part."]_
- Fonts are Shippori Mincho B1 and Zen Kaku Gothic New from Google Fonts (SIL Open Font License).
- banner.svg. _[your own, or source and licence]_
- Libraries are React, React Router, Vite, Express, Mongoose, bcryptjs, jsonwebtoken, helmet, cors, cookie-parser, express-rate-limit, dotenv and supertest, all under the MIT licence.
