# Changelog

All notable changes to Tusk2 are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 0.1.3 - 2026-12-27

Patch for same-browser freshness. Product version: `APP_VERSION` in `packages/shared`.

### Added

- Same-browser tabs refresh after a local write or successful sync (`BroadcastChannel` + IndexedDB rehydrate). A quiet pull or peer change toasts “Task updated” after the list already shows the new row.
- A signed-in, online, virgin device shows a first-sync splash until it adopts the account document. Create stays blocked during that splash; signed-out local CRUD stays available.

### Fixes

- The first-sync splash no longer returns on reload after this browser has persisted an Automerge doc, including an empty account with zero live tasks.

### Documentation

- Living docs now match 0.1.2 TaskSheet width/wrap, shipped sync-on-focus, recorded two-device / Scenario A QA, and Phase D gaps for offline fonts plus the service-worker update prompt.
- [SPLASH_QA.md](docs/planning/SPLASH_QA.md): manual first-sync splash scenarios and pass table.
- `docs/ops/PRODUCTION-DEPLOY.md`: repeat production deploy runbook (backup, tag checkout, rebuild, smoke, rollback). Production remains on **v0.1.2** until this tag is deployed.

## 0.1.2 - 2026-12-24

Patch for TaskSheet layout. Product version: `APP_VERSION` in `packages/shared`.

### Changed

- TaskSheet is full-width below `md` and half the viewport from `md` up, so detail/edit/create stay usable on phones and leave the task list visible on desktop.
- A long URL in a task description wraps inside the sheet instead of forcing horizontal scroll.

## 0.1.1 - 2026-12-17

Patch for multi-device sync. Product version: `APP_VERSION` in `packages/shared`.

### Fixes

- `apps/web/Dockerfile`: copy `tsconfig.base.json` and `bun.lockb`; use Debian Bun image for prod web build (Tailwind oxide on Alpine musl failed)
- Multi-device: a second browser with an empty Automerge doc adopts the server document instead of merging independent roots (that merge drops tasks ~50%)
- Multi-device: shared Automerge history always merges, so a delete or a field edit is not discarded because the live-task count dropped or the other device had more tasks. Overlapping pushes take a write lock. Returning to a hidden window pulls; hiding the page flushes a pending sync. A window that stays focused still waits for Phase C.
- Production two-device pass (2026-12-17, bundle `tusk2-sync-focus-4`): a desktop edit reaches a reopened phone; a phone edit and a delete reach a desktop that was hidden and shown again; a phone save locked before the chip is synced still arrives after the phone is opened

### Documentation

- `docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md`: Netlify + Alibaba VPS runbook, progress, Docker web build pitfalls, Git `dubious ownership` / `safe.directory`
- `scripts/ops/vps-bootstrap-ubuntu22.sh`: post-bootstrap notes for git ownership and minimum web Dockerfile commit
- Production live: `https://tusk2.adillaboray.my.id` (first account registered 2026-12-16); `.env.example` notes for `VITE_API_URL` rebuild

### Changed

- `docs/planning/PROGRESS.md`: record prod VPS HTTPS deploy and checklist link
- PWA Scenario A manual PASS on prod (2026-12-16); auth offline UX improvement deferred to `NEXT_PLAN` Phase D
- Phase A: first-sync splash while a new device quietly adopts the server document (not implemented)
- Phase A sync-on-focus shipped. Toast or row highlight is still optional. Live refresh while both screens stay open stays in Phase C

## 0.1.0 - 2026-12-11

First tagged MVP release (topology B, single-user account). Product version: `APP_VERSION` in `packages/shared`.

### Features

- Local-first task CRUD with Automerge CRDT, IndexedDB projections, and HTTP `sync.pushPull`
- First sync adopts the client Automerge document (no virgin empty `from()` merge)
- Image attachments: content-addressed blobs, offline pending queue, flush before sync; CORS allows `x-file-name`
- Tasks datatable (filter/sort/page), single TaskSheet (detail ↔ edit ↔ create), shell SyncChip + AuthMenu
- Organize library: list-first tags/categories with create, rename, soft-delete, and usage counts
- App shell footer shows client version (`Tusk2 v0.1.0`); SyncChip dialog keeps API/topology detail
- Docker Compose (dev + prod-like), smoke script, OpenAPI from shared Zod, pino JSON logs

### Fixes

- Blob PUT path inserts DB + volume when browser sends `x-file-name` (CORS allow-headers)
- Soft-deleted tags/categories removed from local IndexedDB projections on reproject

### Refactor

- Client DocStore + SyncEngine split (ports for token, blob flush, pushPull, notifyError); `crdt-store` façade retained
- Removed unused nested `vite-monorepo` historical scaffold

### Documentation

- Planning docs (PRD, PROGRESS, GRILL, NEXT_PLAN, PWA_QA, ACCEPTANCE_SYNC) aligned to shipped MVP
- Design docs (architecture, security, ui, SITEMAP) + `docs/GLOSSARY.md` (DocStore / SyncEngine)
- Agent skills catalog and Cursor rules (elephant, local-first, security, UI, graphify, git, release)

### Tests

- `scripts/verify-task-images.mjs` — task CRUD + blob DB insert
- `scripts/verify-offline-client-sim.mjs` — pending blob → reconnect flush → sync
- `scripts/smoke-compose.sh` — health, auth, tasks.list, web, blob PUT/GET, CORS
