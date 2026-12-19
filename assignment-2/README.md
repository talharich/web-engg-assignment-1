# Campus Conference Scheduler: Assignment 2 (PHP + Fetch)

**CS344 Web Engineering, Assignment 2.** Assigned idea: **#32, Campus Conference Scheduler**: session proposals, track/room capacity, schedule conflict detection, attendee registration and change notifications.
Individual rule / data variant from instructor: _[write yours here]_

This is the Assignment 1 app with a real server behind it. Sessions, rooms, organisers, registrations and notifications now live in an SQLite database. PHP (PDO) serves them as JSON, and the browser loads and changes them with `fetch()` and `async/await`, without page reloads. The user problem, records and visual design are the same as Assignment 1 ([`../`](../)).

## Run it locally

**You need:** PHP 8.5 with the `pdo_sqlite` extension. No Composer, no npm, no separate database server.

### Windows
1. Download **PHP 8.5, VS17 x64 Non Thread Safe (zip)** from https://windows.php.net/download and unzip it to `C:\php`.
2. Add `C:\php` to your PATH (Start → "Edit the system environment variables" → Environment Variables → Path → New).
3. In `C:\php`, copy `php.ini-development` to `php.ini`, open it, and remove the `;` in front of these lines:
   ```ini
   extension_dir = "ext"
   extension=pdo_sqlite
   extension=sqlite3
   extension=mbstring
   ```
4. Open a new terminal and check: `php -v` shows 8.5, and `php -m` lists `pdo_sqlite`.

### Start the app (any OS)
```bash
cd assignment-2
php -S localhost:8000 -t public
```
Open http://localhost:8000. On the first request the database file `data/scheduler.sqlite` is created and filled with the sample data.

Reset the database to the sample data at any time:
```bash
php database/seed.php
```

### Demo organiser accounts (sample data only)
| Username | Password | Owns |
|---|---|---|
| `ayesha` | `Campus#2026` | Keynote, Prompting Responsibly, Secure Coding, Accessible Interfaces, Machine Learning |
| `omar` | `Campus#2026` | CV Clinic, Internship Panel, Password Hygiene |

Attendees register without an account.

## What changed from Assignment 1
| Assignment 1 | Assignment 2 |
|---|---|
| Data in a JavaScript array, lost on reload | SQLite database through PHP PDO |
| Clash and capacity checks in the browser | Same checks on the server, with prepared statements |
| Anyone could move or cancel anything | Organisers sign in; only a session's owner can edit, move, cancel or delete it |
| Create and move only | Full CRUD: create, read, **edit (update)**, move, cancel, **delete** |
| No loading or error states | Loading, success, empty and error states for every request |
| | CSRF tokens, output encoding, secure session cookie, Content-Security-Policy |

## Files
```
assignment-2/
  public/              the only folder the web server exposes
    index.php          page shell; server-renders a no-JavaScript copy of the programme with e()
    api.php            JSON API (all routes below)
    app.js             fetch/async-await client, rendering, forms, states
    styles.css         Assignment 1 theme + new states
    banner.svg
  src/
    bootstrap.php      PDO connection, session + CSRF, security headers, e() helper
    scheduler.php      validation, clash checks, ownership checks
  database/
    schema.sql         tables, keys and constraints
    seed.php           creates the tables and inserts the sample data
  tests/api_test.php   15 automated HTTP tests
  data/                SQLite file is created here (git-ignored)
  screenshots/
```

## Database schema
| Table | Purpose | Key rules |
|---|---|---|
| `users` | organisers who can sign in | unique username, `password_hash()` |
| `rooms` | Auditorium (120), Room B204 (30), Lab C12 (16) | capacity > 0 |
| `sessions` | the programme | FK to `rooms` and `users` (owner); CHECKs on title/speaker length, track, day, end after start, expected 1 to 500 |
| `registrations` | attendees per session | FK to `sessions` with `ON DELETE CASCADE`; `UNIQUE(session_id, email)` |
| `notices` | change notifications | |

## JSON API (`public/api.php`)
| Method | Route | Who | Does |
|---|---|---|---|
| GET | `?r=bootstrap` | anyone | signed-in user, CSRF token, rooms, tracks |
| GET | `?r=sessions` | anyone | the programme, with seats taken and `mine` flag |
| POST | `?r=sessions` | signed in | propose a session |
| PUT | `?r=sessions&id=N` | owner | edit every field |
| PATCH | `?r=sessions&id=N` | owner | `{room_id}` move room, or `{cancelled:true}` cancel |
| DELETE | `?r=sessions&id=N` | owner | delete a session and its registrations |
| POST | `?r=registrations` | anyone | register to attend |
| GET | `?r=notices` | anyone | latest 12 notifications |
| POST | `?r=login`, `?r=logout` | | sign in / out |

Status codes: `200/201` success, `400` bad JSON, `401` not signed in, `403` bad CSRF token or not the owner, `404` not found, `409` clash/full/duplicate, `422` invalid fields (with a message per field), `500` server error (details only in the server log).

## Security and validation
- **Prepared statements** for every query that contains user input (`$pdo->prepare()` + `execute()`); no string-built SQL with user values.
- **Server-side validation** of every field (length, allowed track/room/day, 15-minute time grid, end after start, capacity, email format) plus room clash, speaker clash, overlapping registration, duplicate and full checks. Browser validation is still there for convenience but is not trusted.
- **Output encoding:** PHP pages print user data only through `e()` (`htmlspecialchars` with `ENT_QUOTES`). The browser inserts API data with `textContent`/`append()`, never `innerHTML`. JSON is sent with `JSON_HEX_TAG` etc. Tested with titles like `<script>alert(1)</script>`.
- **Session ownership:** each session has an `owner_id`; edit, move, cancel and delete return `403` unless you own it.
- **CSRF:** a random 32-byte token per PHP session; every POST/PUT/PATCH/DELETE must send it in the `X-CSRF-Token` header, compared with `hash_equals()`. The token and session id are regenerated on sign-in and sign-out.
- **Session cookie:** `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS, strict mode.
- **Passwords:** `password_hash()` / `password_verify()`, with a short delay after a wrong password.
- **Headers:** Content-Security-Policy (scripts only from this site), `X-Frame-Options: DENY`, `nosniff`.
- **Folders:** only `public/` is served; `.htaccess` files block `src/`, `database/`, `data/` and `tests/` if the project is dropped into Apache/XAMPP.

## Fetch UI states
- **Loading:** spinner and placeholder rows while the programme loads; buttons switch to "Saving...", "Moving..." and are disabled during a request.
- **Success:** "Done:" messages, the changed card flashes, and the notification feed updates.
- **Empty:** separate messages for "no sessions match your filters" and "the programme is empty".
- **Error:** server messages shown in the form, with field-level errors under each input; if the programme cannot load, an error box with **Try again**.
- **Browser storage:** only the chosen Track and Day filters are kept in `localStorage` (a non-sensitive preference). Nothing about the user or the session is stored there.

## Tests

### Automated (15 tests)
With the app running in one terminal, run in a second terminal:
```bash
php tests/api_test.php
```
Each line shows the test, **PASS/FAIL**, the HTTP status it expected and the one it got. The script resets the database before and after.

```
[ 1] Read the programme (8 sample sessions)                     PASS  expected 200, got 200
[ 2] Propose a session while signed out is refused              PASS  expected 401, got 401
[ 3] Change data without the security (CSRF) token is refused   PASS  expected 403, got 403
[ 4] Sign in with a wrong password is refused                   PASS  expected 401, got 401
[ 5] Sign in as organiser "ayesha"                              PASS  expected 200, got 200
[ 6] Propose with missing and invalid fields                    PASS  expected 422, got 422 (title,speaker,track,room,day,start,end,expected)
[ 7] Propose a slot that double-books the Auditorium            PASS  expected 409, got 409
[ 8] Propose a valid session                                    PASS  expected 201, got 201
[ 9] Update own session (successful update)                     PASS  expected 200, got 200, new title saved
[10] Update another organiser's session is forbidden            PASS  expected 403, got 403
[11] Update a session that does not exist                       PASS  expected 404, got 404
[12] Register with an invalid email                             PASS  expected 422, got 422
[13] Register the same email twice for one session              PASS  expected 409, got 409
[14] HTML in a title is encoded on the PHP page (no XSS)        PASS  expected 200, got 200, encoded
[15] Delete own session, then it is gone                        PASS  expected 200, got 200, removed

15 of 15 tests passed. Database reset to sample data.
```

### Manual checks in the browser
| # | Steps | Expected |
|---|---|---|
| 1 | Signed out: try the Propose form | Form is locked with "Sign in as an organiser" |
| 2 | Sign in as `ayesha`, type 5 spaces as title, speaker "A", Lab C12, 40 expected | Server returns field errors under Title, Speaker and Expected |
| 3 | Edit "Prompting Responsibly", change the title, Save | Saved without reload; notice posted |
| 4 | As `ayesha`, look at "CV Clinic" | No Move/Edit/Cancel: it is owned by Omar |
| 5 | Register `demo@campus.edu` for "Password Hygiene Workshop" | Rejected: overlaps "Accessible Interfaces in Practice" |
| 6 | Cancel "Machine Learning", then Delete it | Struck through, then removed; both posted to the feed |
| 7 | Stop the PHP server and reload | Error box with Try again |
| 8 | Choose Track "Security", reload the page | Filter is remembered |

## Screenshots
| Signed in as organiser | Mobile |
|---|---|
| ![Desktop signed in](screenshots/desktop_signed_in.png) | ![Mobile view](screenshots/mobile_view.png) |

| Server validation errors | Editing a session |
|---|---|
| ![Server validation](screenshots/server_validation.png) | ![Edit mode](screenshots/edit_mode.png) |

| Loading state | Error state with retry |
|---|---|
| ![Loading](screenshots/loading_state.png) | ![Error](screenshots/error_state.png) |

Delete confirmation. The feed shows an `<img onerror>` title rendered as plain text, not run:

![Delete dialog](screenshots/delete_dialog.png)

## Optional: put it online
GitHub Pages cannot run PHP, so the Assignment 1 Pages link stays static. To host this version, use any PHP host, or deploy the included `Dockerfile` (based on `php:8.5-cli`) to a free Docker host such as Render: New → Web Service → this repo, **Root Directory** `assignment-2`, runtime Docker. The SQLite file resets when the service restarts, which is fine for a demo.

## AI assistance and attribution
- **AI:** _[Describe honestly, e.g. "I used Claude (Anthropic) to help build the PHP API, database layer, Fetch client, tests and this README. I reviewed, ran and tested the code and can explain every part."]_
- **Course scaffold:** _[If the instructor's scaffold was used for sessions/CSRF, say which parts; otherwise: "No scaffold was provided; session and CSRF handling are written from scratch in src/bootstrap.php."]_
- **Fonts:** Shippori Mincho B1 and Zen Kaku Gothic New, Google Fonts (SIL Open Font License).
- **banner.svg:** _[your own / source and licence]_
- No frameworks or libraries. PHP standard library only.
