---
name: tusk2-docker-ops
description: Guides Tusk2 Docker Compose setup for API, web, SQLite and blob volumes, healthchecks, env secrets, and JSON log collection across environments. Use when editing compose files, Dockerfiles, env samples, health endpoints, or deployment docs.
---

# Tusk2 Docker Ops

## Production checklist

Repeat production deploy / update: [docs/ops/PRODUCTION-DEPLOY.md](../../../docs/ops/PRODUCTION-DEPLOY.md).  
First-time VPS checklist: [docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md](../../../docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md).  
Prod PWA manual QA: [docs/ops/PWA-PROD-MANUAL.md](../../../docs/ops/PWA-PROD-MANUAL.md).

## Compose expectations

| Service | Role |
|---------|------|
| `api` | Bun API; mounts SQLite + blobs |
| `web` | Static SPA (nginx); prod build stage **Debian Bun** + `tsconfig.base.json` in image (Tailwind oxide) |

Volumes: `tusk2-sqlite`, `tusk2-blobs`  
Health: `GET /health` on API  
Logs: pino JSON to stdout (Compose captures)

## Required env

- `DATABASE_PATH`
- `BLOB_PATH`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `LOG_LEVEL`
- `WEB_ORIGIN` (CORS)

Never commit real secrets; ship `.env.example` only.

## Rules

- Same Compose shape for dev/stage/prod; differ by profiles/images/env
- SQLite WAL; one API writer
- Backup volume before migrations
- Do not expose SQLite port publicly
- Web container serves static assets only — no server secrets in FE image

## Dev compose

```bash
docker compose -f docker-compose.dev.yml up -d
./scripts/smoke-compose.sh
```

Web `:5173` · API `:3001` · volumes for SQLite/blobs + shared `node_modules`.

## Prod-like

```bash
docker compose --env-file .env up -d --build
# After changing VITE_API_URL: build --no-cache web
```

**Prod smoke (example):**

```bash
API_URL=https://tusk2-api.example.com WEB_URL=https://tusk2.example.com ./scripts/smoke-compose.sh
```

VPS `/opt/tusk2`: run `git pull` as user **`deploy`** (repo owner), or `git config --global --add safe.directory /opt/tusk2` if using root — see checklist §C2.

## Smoke

```bash
curl -sf http://localhost:3001/health
./scripts/smoke-compose.sh
# deeper: task CRUD + images + offline queue contract
bun ./scripts/verify-task-images.mjs
bun ./scripts/verify-offline-client-sim.mjs
docker compose -f docker-compose.dev.yml logs -f api
```

`smoke-compose.sh` asserts blob PUT/GET and CORS `Access-Control-Allow-Headers` includes `x-file-name`.  
Dev bind: `./apps/api/data:/data` so host SQLite + `blobs/` match the API container.
