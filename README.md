# Task Manager

REST API with JWT auth and role-based access, plus a small vanilla-JS UI to
drive it. Node/Express/Mongo.

Built for the Primetrade.ai backend intern assignment. Went a bit past the
brief: account lockout, full-text search on tasks, an admin panel in the UI,
and a docker-compose so the whole thing comes up in one command.

## What's in it

Backend:

- register / login, bcrypt (12 rounds), JWT
- roles: `user` and `admin`. Users see only their own tasks; admins see
  everything and can list users.
- tasks CRUD with pagination, filtering (status, priority), sorting, search
- versioned under `/api/v1`
- Swagger docs at `/api-docs`
- input validation (express-validator) + NoSQL-injection scrub
  (express-mongo-sanitize)
- helmet, CORS, rate-limit (100 req / 15 min per IP)
- account lockout: 5 failed logins locks the account for 15 min (HTTP 423)
- full-text search on tasks: `GET /tasks?q=bug`
- global error handler, consistent response envelope

Frontend:

- login / register page
- dashboard, JWT-gated (redirects to login if the token is missing/expired)
- tasks CRUD with a modal form, stats cards, status filter tabs
- debounced live search bar that hits `?q=` on the backend
- overdue tasks get a red left border and an "Overdue" badge
- admin panel at `/admin.html`. The nav link only appears when the logged-in
  user is an admin; non-admins who type the URL directly get bounced back.
  Calls `/auth/users` and shows everyone with role and join date.
- toast notifications for success / error feedback

Extras:

- Dockerfile (multi-stage, non-root user) + docker-compose.yml with Mongo
- `.env.example` so setup is copy-paste

## Stack

Node 18, Express 4, MongoDB 7 + Mongoose, jsonwebtoken, bcryptjs,
express-validator, helmet, express-rate-limit, express-mongo-sanitize,
swagger-jsdoc + swagger-ui-express, morgan (dev). Frontend is plain
HTML/CSS/JS, no build step.

## Folder layout

```
backend/
  config/db.js
  controllers/    authController.js, taskController.js
  middleware/     auth.js, roleCheck.js, validate.js
  models/         User.js, Task.js
  routes/v1/      authRoutes.js, taskRoutes.js
  utils/errorHandler.js
  server.js
  swagger.js
frontend/
  index.html              # login / register
  dashboard.html          # tasks dashboard
  admin.html              # admin-only user list
  css/style.css
  js/
    api.js                # fetch wrapper, token handling
    auth.js               # login/register page
    dashboard.js          # dashboard page, CRUD, search
    admin.js              # admin page
Dockerfile
docker-compose.yml
.dockerignore
README.md
SCALABILITY.md
```

## Running it (local)

Need Node 18+ and a MongoDB you can connect to (local install or Atlas URI).

```bash
cd backend
npm install
cp .env.example .env    # edit values
npm run dev
```

Open http://localhost:5000 for the UI, `/api-docs` for Swagger,
`/api/health` for a liveness ping.

### `.env`

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/taskmanager
JWT_SECRET=change-this-to-a-long-random-string
JWT_EXPIRE=7d
NODE_ENV=development
```

## Running it (docker)

```bash
docker compose up --build
```

That starts Mongo + the API together. Data persists in a named volume
(`mongo-data`). To override the JWT secret:

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```

Teardown with `docker compose down -v` (the `-v` wipes the volume).

## API

Everything is under `/api/v1`. Responses look like:

```json
{ "success": true, "message": "...", "data": { ... } }
```

On validation failures the body also has an `errors` array of
`{ field, message }`.

### Auth

| Method | Path             | Who          | Notes                              |
| ------ | ---------------- | ------------ | ---------------------------------- |
| POST   | `/auth/register` | public       | returns JWT                        |
| POST   | `/auth/login`    | public       | returns JWT; 423 if locked out     |
| GET    | `/auth/me`       | any logged   |                                    |
| GET    | `/auth/users`    | admin        | list all users                     |

### Tasks (all need `Authorization: Bearer <jwt>`)

| Method | Path          | Notes                                       |
| ------ | ------------- | ------------------------------------------- |
| GET    | `/tasks`      | list, see query params below                |
| POST   | `/tasks`      | create                                      |
| GET    | `/tasks/:id`  | fetch one (ownership enforced)              |
| PUT    | `/tasks/:id`  | partial update (ownership enforced)         |
| DELETE | `/tasks/:id`  | delete (ownership enforced)                 |

Query params on `GET /tasks`:

- `status` — `pending` / `in-progress` / `completed`
- `priority` — `low` / `medium` / `high`
- `q` — text search across title and description, results ranked by
  relevance
- `page`, `limit` — pagination, default page=1 limit=10
- `sortBy` — e.g. `-createdAt` (prefix `-` = desc). Ignored when `q` is
  set, since relevance takes over.

Non-admins only ever see their own rows. Admins see all.

## Data model

`User`

```
name          string,  required, max 50
email         string,  required, unique, lowercased
password      string,  required, min 6, bcrypt, hidden by default
role          'user' | 'admin', default 'user'
loginAttempts number,  hidden, bumped on bad login
lockUntil     date,    hidden, set when attempts >= 5
createdAt, updatedAt
```

`Task`

```
title        string, required, max 100
description  string, max 500
status       'pending' | 'in-progress' | 'completed', default 'pending'
priority     'low' | 'medium' | 'high', default 'medium'
dueDate      date, optional
user         ObjectId, ref 'User'
createdAt, updatedAt
```

Indexes on Task:

- `{ user: 1, status: 1 }` — filtered listings per user
- `{ user: 1, createdAt: -1 }` — default "newest first" sort
- `{ title: 'text', description: 'text' }` — for `?q=`

## Security, briefly

- passwords never touched as plaintext after the pre-save hook
- JWT signed with HS256, secret from env, TTL configurable
- brute-force defense in two layers: per-account lockout (5 / 15 min) and
  per-IP rate-limit on `/api/` (100 / 15 min)
- express-mongo-sanitize drops any `$`-prefixed keys from input so clever
  `{"$gt": ""}` payloads don't hit the DB
- helmet for security headers, body cap at 10kb, CORS on
- stack traces only leak when `NODE_ENV=development`
- ownership is re-checked in the controller on every read/write, not just at
  the route level — a forged id still 403s

No refresh tokens yet. If this were going to prod I'd drop the access TTL
to ~15 min and add a refresh endpoint backed by a rotating, revocable
token in the DB.

## Scalability

Separate file: [SCALABILITY.md](./SCALABILITY.md). Covers horizontal
scaling, Redis caching, Mongo replica set + sharding, Docker, and a
prod checklist.

## Demo flow for the reviewer

If you want to see everything without digging around, here's the shortest path:

1. `docker compose up --build` (or the local setup above).
2. Open `http://localhost:5000`, register a normal user.
3. Create 3-4 tasks with different statuses and priorities. Give one of them
   a due date in the past to see the red "Overdue" treatment.
4. Type in the search box — it calls `GET /tasks?q=...` after a 250ms debounce.
5. Log out, register a second user but pick the **admin** role on the signup
   form. An "Admin" link appears in the navbar.
6. Click it: `admin.html` lists every account, pulled from the admin-only
   `GET /auth/users` endpoint. If you try to visit that URL as a normal user,
   the page bounces you back.
7. Log out. Try logging in with the wrong password 5 times in a row on any
   account. The 6th attempt returns `423 Locked` with the minutes-remaining.
8. `http://localhost:5000/api-docs` has the full Swagger UI. Paste a JWT into
   the "Authorize" dialog and hit any endpoint.

Siddharth
