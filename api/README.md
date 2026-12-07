# Dhoop API

REST API for the Dhoop app builder: accounts, sign-in, and each user's projects.
NestJS + MongoDB (Mongoose). MongoDB is the only database.

## Run it

```bash
pnpm install
copy api\.env.example api\.env   # then set JWT_ACCESS_SECRET (32+ random characters)
pnpm --filter dhoop-api start:dev
```

- API: `http://localhost:4000/api`
- Interactive docs (Swagger UI): `http://localhost:4000/api/docs`, raw spec at `/api/docs-json`
- MongoDB in Docker: `docker compose -f api/docker-compose.yml up mongo -d`
- Everything in Docker: `docker compose -f api/docker-compose.yml up --build`

The API is part of the pnpm workspace; run package commands from the repository root.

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
| POST | `/builds` 🔒 | Queue an Android APK build from editor data or an uploaded CLI project |
| GET | `/builds` 🔒 | List recent builds |
| GET | `/builds/:id` 🔒 | Poll build status and progress |
| GET | `/builds/:id/logs` 🔒 | Retrieve workflow logs |
| GET | `/builds/:id/download` 🔒 | Download the APK once |
| GET | `/health` | Liveness and database check |

### Saving from the editor

`PUT /projects/:id/data` takes `{ schemaVersion, screens, theme?, apiRequests?, revision? }`. Send back the `revision` you loaded:
if someone else saved in between you get **409**, so one tab can't silently overwrite another.
Omit it for last-write-wins. Each successful save increases `revision` by 1.
Theme and API request definitions are included in version snapshots and restores. Older projects without these
fields use the light theme and an empty API-request list.

## GitHub Actions APK builds

The backend sends workflow-dispatch requests to a separate, public GitHub repository. The repository contains
only the generic workflow and build scripts under [`../build-runner`](../build-runner); copy the *contents* of
that directory to the root of the dedicated build repository. Do not copy user projects there or commit them.
Build source is delivered to the isolated Ubuntu runner through a one-time API endpoint protected by a short-lived
GitHub OIDC token. The API stores temporary ZIPs and APKs in MongoDB GridFS, not on the API server's disk.

Configure the dedicated build repository:

1. Copy `build-runner/.github` and `build-runner/scripts` to its root, then ensure the workflow file is
   `.github/workflows/android-apk.yml` on the configured default/ref branch.
2. Create a fine-grained GitHub token restricted to that repository with **Actions: read and write**. Store it
   only as the API's `GITHUB_ACTIONS_TOKEN`; never put it in the frontend or workflow inputs.
3. Add a repository **variable** named `DHOOP_API_BASE_URL` containing the public HTTPS API base URL, including
   `/api` (for example `https://api.example.com/api`). GitHub-hosted runners cannot reach a developer's localhost.
4. Configure the API's `GITHUB_BUILD_REPOSITORY` as `owner/repo`, `GITHUB_BUILD_REF`, `GITHUB_BUILD_WORKFLOW`,
   and `BUILD_GITHUB_WORKFLOW_REF`. The latter must exactly match
   `owner/repo/.github/workflows/android-apk.yml@refs/heads/main` (adjust owner, repository, branch and filename).
5. To make release updates install over previous releases, configure all four build-repository secrets:
   `APK_SIGNING_KEYSTORE_BASE64`, `APK_SIGNING_KEYSTORE_PASSWORD`, `APK_SIGNING_KEY_ALIAS`, and
   `APK_SIGNING_KEY_PASSWORD`. If none are set, the runner creates a temporary signing key; the APK is signed,
   but subsequent builds will not have the same signing identity. Partial configuration fails the signing job.
6. Set the same API environment in deployment, then restart the API. With Docker Compose, copy
   `api/.env.example` to `api/.env`, fill the values, and run
   `docker compose -f api/docker-compose.yml up --build`.

The `BUILD_*` settings in `api/.env.example` limit daily builds, queue size, concurrency, timeout, archive sizes,
source and artifact retention, and history. Defaults allow three builds per UTC day per user, one active build
per user, two global runner slots, and a queue of twenty. These are configurable safeguards, not unlimited usage.
The standard hosted runner quota and repository concurrency still apply; GitHub's billing and usage rules can
change, so check the [Actions usage limits](https://docs.github.com/en/actions/administering-github-actions/usage-limits-billing-and-administration)
and [Actions billing documentation](https://docs.github.com/en/billing/managing-billing-for-github-actions/about-billing-for-github-actions).

For `sourceMode: "editor"`, the runner scaffolds a React Native CLI project using `BUILD_REACT_NATIVE_VERSION`
and replaces its `App.tsx` with the generated editor screen. For `sourceMode: "upload"`, submit a ZIP containing
one React Native CLI Android project (`package.json`, `android/gradlew`, Gradle settings and app build file).
The API and runner reject unsafe paths, symlinks, credentials, keystores, dependency folders and oversized archives.
Dependency install and Gradle scripts are untrusted; they run only on a fresh GitHub-hosted runner and receive no
APK signing secrets. Signing runs in a separate job.

Example editor build request:

```bash
curl -X POST http://localhost:4000/api/builds \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"projectId":"665f1c2e8a1b2c3d4e5f6a7b","platform":"android","buildType":"release","appName":"My App","packageName":"com.example.myapp","versionName":"1.0.0","versionCode":1,"sourceMode":"editor"}'
```

For an upload, send the same fields as `multipart/form-data` and add `sourceArchive=@project.zip`. Poll the returned
build `id` at `/api/builds/:id`; download the completed APK from `/api/builds/:id/download` with the user's bearer
token. The download is authenticated, owner-scoped, and one-time. Workflow logs are available at
`/api/builds/:id/logs`.

**Live acceptance status:** a real dispatch, Gradle build, and APK download have not been run from this checkout:
they require a deployed HTTPS API, a configured public build repository, a GitHub token, and (for stable signing)
keystore secrets. The repository includes runner and backend tests, but these do not substitute for that live run.

The web builder uses `http://localhost:4000/api` by default. To point it elsewhere, set
`VITE_API_BASE_URL` in `web/.env.local`. CORS is currently open to all origins while the web builder is being deployed.

### Build APK from the web editor

After signing in, open a cloud project and click **Build APK** in the editor top bar. The panel submits an
editor build request, polls `GET /builds/:id` every five seconds, shows sanitized workflow logs, and downloads
the authenticated one-time APK from `GET /builds/:id/download`. The access token is sent only in the request
header; it is never placed in a download URL. The build action is shown only when a cloud project is active,
because the backend validates project ownership and builds from the saved project data.

The UI binding is not a substitute for deployment configuration. Before using it against a real runner, configure
`GITHUB_ACTIONS_TOKEN`, `GITHUB_BUILD_REPOSITORY`, `BUILD_GITHUB_WORKFLOW_REF`, and the dedicated repository's
`DHOOP_API_BASE_URL` variable as described above. The API must be reachable over public HTTPS by the GitHub
runner. A local `localhost` API cannot complete the source-transfer step, and this checkout has not claimed a
live Gradle/APK acceptance run.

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
- **Other defaults:** helmet headers, open CORS (temporary), unknown JSON fields rejected,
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
| `pnpm --filter dhoop-api start:dev` | Run with reload |
| `pnpm --filter dhoop-api build` / `pnpm --filter dhoop-api start:prod` | Build and run the API |
| `pnpm --filter dhoop-api typecheck` | Type-check API source and tests |
| `pnpm --filter dhoop-api test` | API unit tests |
| `pnpm --filter dhoop-api test:e2e` | End-to-end tests, run against a real MongoDB |
| `python -m unittest discover -s build-runner\\tests -v` | Test runner archive validation and metadata updates |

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
  builds/        GitHub Actions orchestration, OIDC transfer, GridFS files
  health/
test/            e2e tests (supertest)
```
