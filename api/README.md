# App Builder API (NestJS + MongoDB + TypeScript)

## Run
```bash
cp .env.example .env
docker compose up -d        # starts MongoDB
npm install
npm run start:dev           # http://localhost:4000/api
```

## Endpoints
- `GET    /api/health`
- `POST   /api/projects`        `{ "name": "My App", "tree": {} }`
- `GET    /api/projects`
- `GET    /api/projects/:id`
- `PATCH  /api/projects/:id`    `{ "name"?, "tree"?, "schemaVersion"? }`
- `DELETE /api/projects/:id`
