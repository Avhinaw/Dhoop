# Dhoop API

REST API for the Dhoop app builder: accounts, sign-in, and each user's projects.
NestJS + MongoDB (Mongoose). MongoDB is the only database.

## Run it

```bash
cp .env.example .env        # then set JWT_ACCESS_SECRET (32+ random characters)
docker compose up mongo -d  # or point MONGODB_URI at any MongoDB
npm install
npm run start:dev
```

- API: `http://localhost:4000/api`
- Interactive docs (Swagger UI): `http://localhost:4000/api/docs`, raw spec at `/api/docs-json`
- Everything in Docker: `JWT_ACCESS_SECRET=<random> docker compose up --build`

The server refuses to start if the configuration is invalid (for example a short `JWT_ACCESS_SECRET`).
All settings are in `.env.example`.

## How sign-in works

1. `POST /api/auth/signup` or `/login` returns `{ user, accessToken, refreshToken, expiresIn }`.
2. Send the access token on every other request: `Authorization: Bearer <accessToken>`.
   It is a short-lived JWT (15 minutes by default).
3. When it expires (401), call `POST /api/auth/refresh` with the refresh token. You get a **new pair**,
   and the old refresh token stops working. Store the new one every time.
4. If an already-used refresh token is presented again it is treated as stolen, and all of that user's
   sessions are revoked.

Refresh tokens are random strings stored hashed in MongoDB, so they can be revoked
(`/auth/logout`, `/auth/logout-all`, a password change) and expire on their own.

## Endpoints

Everything is under `/api`. Routes marked 🔒 need the bearer token.

| Method | Path | |
|---|---|---|
| POST | `/auth/signup` | Create an account and sign in |
| POST | `/auth/login` | Sign in |
| POST | `/auth/refresh` | New token pair from a refresh token |
| POST | `/auth/logout` | Revoke one refresh token |
| POST | `/auth/logout-all` 🔒 | Sign out everywhere |
| POST | `/auth/change-password` 🔒 | Change password, returns a new session |
| GET | `/users/me` 🔒 | Current user |
| PATCH | `/users/me` 🔒 | Change name |
| DELETE | `/users/me` 🔒 | Delete the account and all its data (needs the password) |
| POST | `/projects` 🔒 | Create a project (blank "Home" screen unless `screens` is given) |
| GET | `/projects` 🔒 | List yours: `?page&limit&search&sort=updatedAt\|createdAt\|name&order=asc\|desc` |
| GET | `/projects/:id` 🔒 | One project with its screens |
| PATCH | `/projects/:id` 🔒 | Rename / change description |
| DELETE | `/projects/:id` 🔒 | Delete a project and its versions |
| POST | `/projects/:id/duplicate` 🔒 | Copy a project |
| GET | `/projects/:id/data` 🔒 | Editor data: `{ schemaVersion, revision, screens, theme, apiRequests }` |
| PUT | `/projects/:id/data` 🔒 | **Save the editor**: replaces screens, theme, and API requests |
| POST | `/projects/:id/versions` 🔒 | Take a snapshot |
| GET | `/projects/:id/versions` 🔒 | List snapshots |
| GET | `/projects/:id/versions/:versionId` 🔒 | One snapshot with its screens |
| POST | `/projects/:id/versions/:versionId/restore` 🔒 | Restore a snapshot (current data is snapshotted first) |
| DELETE | `/projects/:id/versions/:versionId` 🔒 | Delete a snapshot |
| GET | `/health` | Liveness and database check |

### Saving from the editor

`PUT /projects/:id/data` takes `{ schemaVersion, screens, theme?, apiRequests?, revision? }`. Send back the `revision` you loaded:
if someone else saved in between you get **409**, so one tab can't silently overwrite another.
Omit it for last-write-wins. Each successful save increases `revision` by 1.
Theme and API request definitions are included in version snapshots and restores. Older projects without these
fields use the light theme and an empty API-request list.

The web builder uses `http://localhost:4000/api` by default. To point it elsewhere, set
`VITE_API_BASE_URL` in `web/.env.local`. The API's `CORS_ORIGIN` must include the web builder's origin.

```bash
# sign up, then create and save a project
TOKEN=$(curl -s localhost:4000/api/auth/signup -H 'content-type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","password":"correct horse"}' | jq -r .accessToken)

ID=$(curl -s localhost:4000/api/projects -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"name":"My app"}' | jq -r .id)

curl -s -X PUT localhost:4000/api/projects/$ID/data -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schemaVersion":1,"revision":0,"screens":[{"id":"s1","name":"Home","root":{"id":"root","type":"View","props":{},"style":{"flex":1},"children":[]}}]}'
```

## Data and security notes

- **Ownership:** every project query is scoped to the signed-in user. Someone else's project returns
  `404`, the same as one that doesn't exist.
- **Passwords:** bcrypt (cost `BCRYPT_ROUNDS`, 12 by default), 8-72 bytes. Wrong password and unknown email
  give the same response.
- **Rate limits:** 120 requests/minute per IP overall, and 10/minute on signup, login, refresh and
  change-password. Set `TRUST_PROXY=true` behind a reverse proxy so the real client IP is used.
- **Other defaults:** helmet headers, CORS limited to `CORS_ORIGIN`, unknown JSON fields rejected,
  5 MB request bodies.
- **Limits:** 200 projects per user and 50 snapshots per project (oldest are dropped; both adjustable
  in `.env`), plus 50 screens, 5,000 nodes and 100 API requests per project.
- **Project data validation** (`src/projects/project-data.validator.ts`) checks structure and safety:
  every node has `id`, `type`, `props`, `style`, `children`; ids are unique; depth and size are bounded;
  keys that MongoDB would read as operators (`$...`, `a.b`) are refused. It does **not** check which
  components exist or which props and styles are valid for them. The editor's `@dhoop/schema` does that
  on the client. To enforce it on the server too, call `parseProject` from `@dhoop/schema` inside
  `validateProjectData`; nothing else needs to change.
- Access tokens are stateless: a deleted user's token stays valid until it expires (15 minutes by default).

## Scripts

| | |
|---|---|
| `npm run start:dev` | Run with reload |
| `npm run build` / `npm run start:prod` | Build and run `dist/main` |
| `npm run typecheck` | Type-check everything, including tests |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests, run against a real MongoDB |

The e2e tests need a MongoDB on `127.0.0.1:27017` (or set `TEST_MONGODB_URI`). Each test file creates
its own temporary database and drops it afterwards.

## Layout

```
src/
  main.ts, app.module.ts, app.setup.ts   bootstrap, wiring, shared app config
  config/        environment validation
  common/        auth guard, @Public / @CurrentUser, id pipe, validators
  auth/          signup, login, refresh, logout, change password
  tokens/        access-token signing, refresh-token storage and rotation
  users/         profile and account deletion
  projects/      projects, project data, versions, data validator
  health/
test/            e2e tests (supertest)
```
