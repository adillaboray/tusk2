# Grill Summary — Tusk2 MVP

Status: **confirmed** (MVP product stories implemented; ops/QA + phase-2 remain)  
Topology: **B** (solo, multi-device)  
Auth: **single-user account** (email + password)

## Summary

- **Scope:** Local-first PWA task manager with tags, categories, descriptions, image attachments, progress tracking, standard datatable (paginate/filter/sort), Bun API, SQLite **server**, client projections, Docker Compose, tRPC + OpenAPI, structured logging.
- **Behavior:** Offline-capable after first load; edits merge via Automerge CRDT; lists query **projections** (client IndexedDB MVP; server SQLite); blobs out-of-band; sync when online with authenticated device session. Happy path: register/login → create tasks offline → sync on reconnect (boot + `online` + Sync now). Failure paths: sync conflict auto-merge (CRDT); auth failure blocks sync not local edits; oversized/invalid images rejected; UI must not blank if local init fails.
- **Constraints:** Bun workspaces monorepo; TanStack Router SPA + Vite + Shadcn (curated); Bun + SQLite (WAL) server; English UI MVP; no topology C in MVP.
- **Decisions:**
  - Topology B + single-user account
  - Access **JWT** + opaque **refresh** (hashed server-side); devices bound to account; tokens in IndexedDB for SPA MVP
  - Automerge for mergeable fields; projections for datatable
  - **Client projections = IndexedDB** (not OPFS SQLite) until sql.js/Vite WASM path is stable
  - Sync MVP = HTTP full-doc Automerge merge (`sync.pushPull`); WS/protocol upgrade later
  - Offset pagination, page size 20; **flat** list query params for OpenAPI
  - Status enum + optional 0–100 progress (list UX: semantic badge + progress bar)
  - Attachments: jpeg/png/webp, ≤5MB, ≤10/task, content-addressed blobs (API + task-dialog UI + offline pending queue)
  - Organize: **create/assign tags & categories** in MVP; task Sheet supports **inline create** tag/category; list/edit/delete UI deferred
  - tRPC primary; OpenAPI from shared Zod; Hono on Bun
  - pino JSON logs to stdout (no task body/blob contents)
  - Dev env: `docker-compose.dev.yml` + `scripts/smoke-compose.sh`
  - Dual UI stack: shell `apps/web` base-nova; features `@tusk2/ui` until migrate
- **Assumptions:** One human owns one account across devices; no team sharing; magic-link not required; curated Shadcn only.

## Explicitly out of MVP

- Multi-user workspaces, roles, invites → [NEXT_PLAN.md](./NEXT_PLAN.md) Phase E
- Postgres / multi-region HA
- Native mobile apps
- Full unused Shadcn component museum → NEXT_PLAN Phase D
- Client SQLite/OPFS (IndexedDB projections for MVP) → NEXT_PLAN Phase C
- WS / Automerge sync-protocol (HTTP full-doc merge for MVP) → NEXT_PLAN Phase C
- Multi-tab live list / BroadcastChannel / sync-on-focus (tabs share origin but not in-memory store; Sync now required today) → NEXT_PLAN Phase A
- Password change + per-device revoke → NEXT_PLAN Phase B
- Tag/category delete/edit Organize UI → NEXT_PLAN Phase D
- Heavy OTel/Loki stack (phase-2)

## Compliance pointer

See [PROGRESS.md](./PROGRESS.md) for story-by-story Done / Partial / Not done.  
Phased backlog: [NEXT_PLAN.md](./NEXT_PLAN.md) (A FE freshness → B BE security → D polish → C sync scale → E Topology C).
