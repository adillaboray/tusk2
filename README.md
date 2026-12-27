# Tusk2

Local-first, offline-capable task manager (PWA) — solo multi-device sync (topology B) with single-user accounts.

**MVP status (0.1.3):** foundation + sync/media + tasks/org UI shipped. Same-browser tabs refresh after a local write; a virgin signed-in device shows a first-sync splash. Blob upload + first-sync Automerge path verified (2026-12-11). Ops/QA logs and phase-2 work live in [PROGRESS](docs/planning/PROGRESS.md) / [NEXT_PLAN](docs/planning/NEXT_PLAN.md).  
**Release notes:** [CHANGELOG.md](CHANGELOG.md)

## Stack

- **Monorepo:** Bun workspaces
- **Web:** Vite, TanStack Router, Shadcn-style UI, Automerge, IndexedDB projections, PWA
- **API:** Bun, Hono, tRPC, OpenAPI, `bun:sqlite`, blobs, pino
- **Ops:** Docker Compose (dev + prod-like)

## Docs

| Doc | Link |
|-----|------|
| Progress vs spec | [docs/planning/PROGRESS.md](docs/planning/PROGRESS.md) |
| Next / deferred plan | [docs/planning/NEXT_PLAN.md](docs/planning/NEXT_PLAN.md) |
| Sync acceptance | [docs/planning/ACCEPTANCE_SYNC.md](docs/planning/ACCEPTANCE_SYNC.md) |
| PWA QA | [docs/planning/PWA_QA.md](docs/planning/PWA_QA.md) |
| Verify scripts | `scripts/smoke-compose.sh`, `scripts/verify-task-images.mjs`, `scripts/verify-offline-client-sim.mjs` |
| PRD | [docs/planning/PRD.md](docs/planning/PRD.md) |
| Skills catalog | [docs/planning/SKILLS.md](docs/planning/SKILLS.md) |
| Architecture | [docs/designs/architecture.md](docs/designs/architecture.md) |
| Security | [docs/designs/security.md](docs/designs/security.md) |
| UI / UX | [docs/designs/ui.md](docs/designs/ui.md) |
| Design sitemap | [docs/designs/SITEMAP.md](docs/designs/SITEMAP.md) |
| Production deploy (repeat) | [docs/ops/PRODUCTION-DEPLOY.md](docs/ops/PRODUCTION-DEPLOY.md) |
| Production first VPS | [docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md](docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md) |
| Spec Kit | [docs/speckit/README.md](docs/speckit/README.md) |

## Quick start (local)

```bash
cp .env.example .env
bun install
bun run dev:api   # :3001
bun run dev:web   # :5173
```

- App: `http://localhost:5173`
- API root: `http://localhost:3001/`
- Health: `http://localhost:3001/health`
- OpenAPI: `http://localhost:3001/openapi.json`

## Docker

### Dev (hot reload) — recommended

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d
./scripts/smoke-compose.sh
# optional deeper checks (task CRUD + images + offline queue contract):
bun ./scripts/verify-task-images.mjs
bun ./scripts/verify-offline-client-sim.mjs
```

Web: `http://localhost:5173` · API: `http://localhost:3001`  
Smoke covers health, auth, tasks.list, web shell, **blob PUT/GET**, and CORS `x-file-name`.

### Prod-like images

```bash
docker compose up --build
# WEB_URL=http://localhost:8080 ./scripts/smoke-compose.sh
```

## Packages

| Path | Package |
|------|---------|
| `apps/api` | `@tusk2/api` |
| `apps/web` | `@tusk2/web` |
| `packages/shared` | `@tusk2/shared` |
| `packages/ui` | `@tusk2/ui` |
| `packages/api-types` | `@tusk2/api-types` |
