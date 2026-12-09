# Architecture — Tusk2 MVP

**Elephant design doc**  
**Status:** Living — MVP product paths shipped; see [PROGRESS.md](../planning/PROGRESS.md)  
**Topology:** B (solo, multi-device) · **Auth:** single-user account · **App version:** 0.1.0

Related: [PRD](../planning/PRD.md) · [Security](./security.md) · [UI](./ui.md) · [Grill](../planning/GRILL_SUMMARY.md) · [NEXT_PLAN](../planning/NEXT_PLAN.md) · [SITEMAP](./SITEMAP.md)

---

## 1. Goals

- Local-first UX with CRDT merge across a user’s devices
- Queryable datatable via **projections** (not CRDT scans)
- One schema source (Zod) → tRPC + OpenAPI
- Clear client vs server storage roles (server SQLite WAL always)
- Docker Compose operable (dev hot-reload + prod-like images)

## 2. System context

```mermaid
flowchart LR
  subgraph pwa [PWA_Web]
    Router[TanStackRouter]
    UI[Shadcn_TableCards]
    Automerge[Automerge_Docs]
    LocalProj[IndexedDB_Projections]
    SW[ServiceWorker]
  end
  subgraph compose [Docker_Compose]
    Api[Bun_Hono_tRPC_OpenAPI]
    Auth[Auth_JWT]
    Sync[Sync_HTTP]
    ServerSQLite[SQLite_WAL]
    Blobs[Blob_Volume]
    Logs[Stdout_JSON_Logs]
  end
  Router --> UI
  UI --> Automerge
  Automerge --> LocalProj
  Automerge -->|authenticated_sync| Sync
  Sync --> ServerSQLite
  Auth --> Api
  Api --> ServerSQLite
  UI -->|upload_download| Blobs
  Api --> Logs
  SW --> Router
```

## 3. Source-of-truth rules

| Concern | Source of truth | Notes |
|---------|-----------------|-------|
| Mergeable task/tag/category fields | Automerge docs | title, desc, status, progress, id links |
| List/filter/sort/page | Projections | Client: IndexedDB MVP; Server: SQLite |
| Auth accounts, devices, refresh | Server SQLite | Never CRDT |
| Binary images | Content-addressed blob store | CRDT holds `{hash,name,mime,size}` only |
| Offline durable state | Client Automerge + IndexedDB | Server is replica + sync hub |

**Hard rule:** Server Compose SQLite is **not** the browser’s offline primary store.

**Drift note:** Client OPFS/SQLite was deferred after `sql.js` ESM broke Vite boot (blank page). IndexedDB projections keep the same API contract; OPFS SQLite remains a future upgrade.

## 4. Monorepo layout (implemented)

```text
apps/web             Vite SPA, TanStack Router, PWA, Automerge, IndexedDB projections, Shadcn
apps/api             Bun, Hono, tRPC, OpenAPI, bun:sqlite/WAL, sync, auth, blobs, pino
packages/shared      Zod schemas, datatable contract
packages/ui          Shadcn-style wrappers
packages/api-types   Lightweight client typing helper
docker-compose.yml          Prod-like images
docker-compose.dev.yml      Hot-reload Bun+Vite
scripts/smoke-compose.sh
docs/
```

## 5. Domain model (logical)

### Automerge document shape

- `tasks.{taskId}` → `{ title, description, status, progress, categoryId, tagIds[], attachments[], createdAt, updatedAt, deleted? }`
- `tags.{tagId}` → `{ name, color?, deleted? }`
- `categories.{categoryId}` → `{ name, deleted? }`

### Server SQLite

- `users`, `devices`, `sync_docs`, `task_projections`, `tag_projections`, `category_projections`, `blobs`

### Client projections (IndexedDB keys)

- `tusk2.local.tasks` / `tags` / `categories` (+ Automerge blob `tusk2.automerge.doc`)

## 6. Projection pipeline

1. User mutates Automerge (local, optimistic).
2. Projection writer UPSERT/DELETE into local IndexedDB.
3. When online, client POSTs Automerge save bytes (base64) to `sync.pushPull`.
4. Server merges docs, saves `sync_docs`, updates server SQLite projections.
5. Datatable reads **projections only**.

## 7. Sync protocol (MVP)

- Transport: **HTTP** tRPC `sync.pushPull` (full-doc merge). WS / Automerge sync messages = [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase C.
- Auth: Bearer access JWT; device must be non-revoked. Refresh tokens are **opaque** (hashed at rest), not JWTs.
- Conflict: CRDT field merge; no manual 3-way UI.
- UI status: `synced` | `pending` | `error` | `offline` (shell SyncChip).
- **Client triggers today:** app boot sync when signed in; `window` `online` → `syncNow`; manual **Sync now**.
- **Multi-tab (same browser):** each tab holds its own in-memory Automerge + `subscribeStore`; other tabs do **not** auto-refresh until Sync now / reload. Live cross-tab updates = NEXT_PLAN **Phase A** (BroadcastChannel + sync-on-focus).

## 8. Datatable query contract

Flat scalars (OpenAPI-friendly):

```ts
{
  page: number,       // 1-based
  pageSize: number,   // default 20, max 100
  sortBy: 'updatedAt' | 'title' | 'status' | 'progress',
  sortDir: 'asc' | 'desc',
  status?: 'todo' | 'doing' | 'done',
  tagId?: string,
  categoryId?: string,
  q?: string
}
```

`normalizeTaskListQuery()` maps to internal `{ filters }` for SQL.  
Response: `{ items, total, page, pageSize }`.

**UI presentation:** hand-rolled Shadcn `Table` (`md+`) + mobile cards inside one `TaskDataTable` card — not `@tanstack/react-table` hooks (dependency may be unused; cleanup in NEXT_PLAN Phase D).

### SPA routes

| Path | Role |
|------|------|
| `/` | Tasks datatable |
| `/organize` | Tag/category create (MVP create-only) |
| `/auth` | Sign in / account / devices |

## 9. API surface (tRPC + OpenAPI)

| Router | Procedures |
|--------|------------|
| `auth` | `register`, `login`, `refresh`, `logout`, `logoutAll`, `listDevices` |
| `tasks` | `list`, `listTags`, `listCategories` |
| `sync` | `pushPull` |
| `blobs` | `create` + raw `PUT/GET /blobs/:hash` |

Also: `GET /`, `GET /health`, `GET /openapi.json`.

## 10. Attachments

1. Client validates type/size (`jpeg/png/webp`, ≤5MB, ≤10/task) in task dialog.
2. SHA-256 content hash; meta `{hash,name,mime,size}` written into Automerge only.
3. Bytes stored in IndexedDB pending queue when offline; flushed on `syncNow` via `PUT /blobs/:hash`.
4. Server magic-byte sniff → volume store; preview via authenticated GET → object URL.
5. UI: `apps/web` task dialog attach/remove/preview (see PROGRESS).

## 11. PWA

- `vite-plugin-pwa`: precache shell.
- Network-only for API/blob hosts.
- Data layer is Automerge + IndexedDB, not Cache API JSON.

## 12. Docker Compose

| File | Role |
|------|------|
| `docker-compose.dev.yml` | Bun watch API + Vite `:5173`; named volumes for SQLite/blobs/node_modules |
| `docker-compose.yml` | Built API image + nginx web `:8080` |

Smoke: `./scripts/smoke-compose.sh` (API_URL / WEB_URL overridable).

## 13. Logging

- pino JSON; redact secrets; no task bodies/blob bytes.
- `docker compose -f docker-compose.dev.yml logs -f api`

## 14. Deferred (see [NEXT_PLAN.md](../planning/NEXT_PLAN.md))

Phased backlog (do not pull into MVP casually):

| Phase | Focus |
|-------|--------|
| **A** FE | Multi-tab BroadcastChannel + sync-on-focus |
| **B** BE (+ FE auth UI) | Rate limits, CSP/headers, password change, per-device revoke |
| **C** BE+FE | Incremental/WS sync, tombstone GC, optional client OPFS SQLite |
| **D** FE | Migrate `@tusk2/ui` → shell UI; Organize CRUD; TanStack Table adopt-or-drop |
| **E** Product gate | Topology C / multi-user (new Grill required) |

## 15. Scalability notes

- One SQLite writer per API process.
- Sync doc per user.
- Topology C / Postgres deferred (NEXT_PLAN Phase E).

## 16. Implementation checklist

- [x] Monorepo scaffold
- [x] Shared Zod + OpenAPI path
- [x] Auth + device table + logout/devices UI
- [x] Automerge persist + HTTP sync path
- [x] Projection writer + datatable (local + server) + tag/category filters
- [x] Blob UI pipeline (attach/preview + pending flush)
- [x] Compose dev health + smoke script
- [x] Tasks UX: single datatable card, progressive filters, row ⋯ menu, status/progress visuals
- [x] Task Sheet: one surface for detail ↔ edit ↔ create (no dual drawers)
- [x] Two-browser sync acceptance checklist (run log pending)
- [x] PWA offline QA checklist (browser log pending)
- [ ] Multi-tab live list (BroadcastChannel) — NEXT_PLAN Phase A
- [ ] Sync-on-focus quiet pull — NEXT_PLAN Phase A
- [ ] Prod-like compose smoke gate + CSP — ops / NEXT_PLAN Phase B
