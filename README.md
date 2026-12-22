# Campus Conference Scheduler

CS344 Web Engineering, idea 32: session proposals, room capacity, clash detection, attendee registration and change notifications. The same app is built three times, once per assignment.

**Live:** https://talharich.github.io/web-engg-assignment-1/ (links to all three)
- Assignment 1: https://talharich.github.io/web-engg-assignment-1/assignment-1/
- Assignment 2: https://assignment-2-production-35dd0d5b.up.railway.app/
- Assignment 3: https://assignment-3-production-56b019ef.up.railway.app/

The Railway apps sleep when nobody is using them, so the first visit after a quiet spell takes a few seconds.

| Assignment | Folder | Stack | Hosted on |
|---|---|---|---|
| 1 | [`assignment-1/`](assignment-1/) | HTML, CSS, plain JavaScript | GitHub Pages |
| 2 | [`assignment-2/`](assignment-2/) | PHP 8, PDO, SQLite, Fetch | Railway (Docker) |
| 3 | [`assignment-3/`](assignment-3/) | React, Express, MongoDB | Railway (Docker) and a Railway MongoDB |

Each folder has its own README with how to run it locally. The root `index.html` is only the directory page that GitHub Pages serves.

## Deployment
- **Assignment 1** is plain files, so GitHub Pages serves `assignment-1/` straight from the `main` branch. `.nojekyll` stops Pages from running Jekyll over the other folders.
- **Assignment 2** builds from `assignment-2/Dockerfile` and runs PHP's built-in server. The SQLite file is created and seeded on first start.
- **Assignment 3** builds from `assignment-3/Dockerfile`: the React client is built first, then Express serves it together with the API. It needs `MONGODB_URI`, `JWT_SECRET`, `SEED_PASSWORD`, `CLIENT_ORIGIN` (the app's own address) and `SEED_ON_EMPTY=true`, which loads the demo data once when the database is empty.
