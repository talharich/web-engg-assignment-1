# REST API reference

Base address `http://localhost:4000/api` (the React dev server forwards `/api` there).
All requests and responses are JSON. Sign-in sets an httpOnly cookie named `ccs_token`, which the browser sends automatically.

## Roles

| Role | Can do |
|---|---|
| Visitor (signed out) | Read the programme, summary and notifications. Create an attendee account |
| `attendee` | Everything above, plus register for sessions and manage their own schedule |
| `organiser` | Everything above, plus propose sessions and edit, move, cancel or delete the ones they own |
| `chair` | Everything above for every session, plus approve or reject proposals. The chair's own sessions skip review |

## Errors

Every error has the same shape. `fields` is only present for validation errors.

```json
{ "error": "Please fix the highlighted fields.", "fields": { "title": "Title must be 5 to 80 characters." } }
```

| Status | Meaning |
|---|---|
| 200 | OK |
| 201 | Created (signup, new session, new registration) |
| 204 | Done, nothing to return (logout, delete, leave a session) |
| 400 | Body is not valid JSON |
| 401 | Not signed in, or wrong email or password |
| 403 | Signed in but not allowed (wrong role, not the owner, or request sent from another website) |
| 404 | Session or route does not exist |
| 409 | Conflict. Room or speaker clash, session full, overlapping booking, duplicate email, wrong status |
| 413 | Body larger than 20 KB |
| 422 | Invalid fields, with a message per field |
| 429 | Too many sign-in attempts (10 per 15 minutes) |
| 500 | Unexpected server error (details are only written to the server log) |

## Auth

| Method | Path | Who | Body | Success |
|---|---|---|---|---|
| POST | `/auth/signup` | anyone | `{ name, email, password }` | 201 `{ user }`, signed in as attendee |
| POST | `/auth/login` | anyone | `{ email, password }` | 200 `{ user }` |
| POST | `/auth/logout` | anyone | none | 204 |
| GET | `/auth/me` | anyone | none | 200 `{ user }` (null when signed out) |

Passwords need 8 to 100 characters with at least one letter and one number. They are stored as bcrypt hashes.

## Sessions

| Method | Path | Who | Body or query | Success |
|---|---|---|---|---|
| GET | `/sessions` | anyone | `?q=` `?track=` `?day=1\|2` `?room=<id>` `?available=true` | 200 `{ sessions, total }` approved sessions only |
| GET | `/sessions/mine` | organiser, chair | none | 200 `{ sessions }` own sessions in any status |
| GET | `/sessions/pending` | chair | none | 200 `{ sessions }` review queue |
| GET | `/sessions/:id` | anyone | none | 200 `{ session }` (pending or rejected only for owner or chair) |
| POST | `/sessions` | organiser, chair | session fields | 201 `{ session, message }` pending for organisers, approved for the chair |
| PUT | `/sessions/:id` | owner, chair | session fields | 200 `{ session, message }` editing a rejected proposal sends it back to pending |
| PATCH | `/sessions/:id` | owner, chair | `{ room: <id> }` or `{ cancelled: true }` | 200 `{ session, message }` |
| PATCH | `/sessions/:id/review` | chair | `{ decision: "approve" \| "reject", note }` | 200 `{ session, message }` a note of 5 to 200 characters is required to reject |
| DELETE | `/sessions/:id` | owner, chair | none | 204, registrations removed too |

Session fields

```json
{ "title": "Git for Group Projects", "speaker": "Ali Raza", "track": "Web", "room": "<room id>",
  "day": 1, "start": "16:00", "end": "17:00", "expected": 12 }
```

Server rules. Title 5 to 80 characters. Speaker 3 to 50. Track is one of AI, Web, Security, Careers. Day 1 or 2. Times on the 15-minute grid from 08:00 to 18:00, end after start. Expected 1 to 500 and no more than the room holds. No other live session may use the same room, or the same speaker, at an overlapping time. A move or edit cannot put more registered people in a room than it seats.

Each session in a response looks like this.

```json
{ "id": "...", "title": "...", "speaker": "...", "track": "Web",
  "room": { "id": "...", "name": "Lab C12", "capacity": 16 },
  "day": 1, "start": "16:00", "end": "17:00", "expected": 12,
  "status": "approved", "reviewNote": null, "cancelled": false,
  "owner": { "id": "...", "name": "Omar Farooq" },
  "taken": 3, "full": false, "mine": true, "canManage": true,
  "registered": true, "mySeat": 15, "mySeatLabel": "C3" }
```

## Registrations

| Method | Path | Who | Success |
|---|---|---|---|
| POST | `/sessions/:id/registrations` | signed in | Body `{ seat }` is optional. 201 `{ seat, seatLabel, message }`. Without a seat the lowest free one is given. 409 when cancelled, full, already booked, overlapping another of your sessions, or the seat is taken. 422 for a seat outside the room |
| PATCH | `/sessions/:id/registrations/me` | signed in | `{ seat }` moves you to another free seat. 200 `{ seat, seatLabel, message }` |
| DELETE | `/sessions/:id/registrations/me` | signed in | 204, or 404 if you were not registered |
| GET | `/sessions/:id/seats` | anyone | 200 `{ capacity, room, taken, mine, reserved, reservedFor }` seat numbers only, never names |
| PUT | `/sessions/:id/reserved` | owner, chair | `{ seats: [numbers], note }` 200 `{ session, message }`, 403 not yours, 409 a seat is already booked, 422 seat out of range |
| GET | `/sessions/:id/registrations` | owner, chair | 200 `{ registrations }` attendee list with seats |

Seats are numbered from 1 at the front left. The label is the row letter and the seat in that row, for example `C4`. Rows hold 4 seats in rooms of up to 16, 6 in rooms of up to 30, and 12 in bigger rooms. Two people can never hold the same seat, because of a unique index on session and seat. When a session moves to a smaller room, anyone sitting past the last seat is given the lowest free seat.

The owner or the chair can hold seats back for guests, such as speakers or judges, with an optional note like "Guest speakers". Held seats cannot be booked, count towards a session being full, and are skipped when someone books any free seat. The list is sent whole each time, so an empty list releases them all. A seat an attendee already holds cannot be held. If a session moves to a smaller room, held seats past the last seat are dropped, and attendees are seated before held seats are kept.
| GET | `/me/registrations` | signed in | 200 `{ sessions }` your personal schedule |

## Other

| Method | Path | Who | Success |
|---|---|---|---|
| GET | `/rooms` | anyone | 200 `{ rooms, tracks }` |
| GET | `/notices` | anyone | 200 `{ notices }` latest 15 change notifications |
| GET | `/stats` | anyone | 200 `{ totals, roomUse, tracks, fullest }` summary view |
| GET | `/users` | chair | 200 `{ users }` |
| GET | `/health` | anyone | 200 `{ ok: true }` |
