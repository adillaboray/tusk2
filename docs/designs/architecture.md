# Architecture — Tusk2 MVP

**Elephant design doc**  
**Status:** Living — MVP product paths shipped; see [PROGRESS.md](../planning/PROGRESS.md)  
**Topology:** B (solo, multi-device) · **Auth:** single-user account · **App version:** 0.1.3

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
3. When online, client flushes pending blobs, then POSTs Automerge save bytes (base64) to `sync.pushPull`.
4. Server: **first sync** for a user **adopts** the client doc; later syncs **merge** with stored `sync_docs`. Then save + update server SQLite projections.
5. Datatable reads **projections only**.

## 7. Sync protocol (MVP)

- Transport: **HTTP** tRPC `sync.pushPull` (full-doc merge). WS / Automerge sync messages = [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase C.
- Auth: Bearer access JWT; device must be non-revoked. Refresh tokens are **opaque** (hashed at rest), not JWTs.
- Conflict: CRDT field merge; no manual 3-way UI.
- **First sync:** if no `sync_docs` row, persist client bytes as-is. Do **not** `Automerge.merge` with a virgin `Automerge.from({tasks:{},…})` — independent empty roots can drop client tasks (~50% flake). Shared-history merge after that is reliable.
- UI status: `synced` | `pending` | `error` | `offline` (shell SyncChip).
- **Client modules:** **DocStore** (`doc-store.ts`) owns Automerge + local projections + status bus; **SyncEngine** (`sync-engine.ts`) owns hub I/O via injected ports (token, blob flush, pushPull, notifyError). `crdt-store.ts` is a thin re-export façade for UI imports. See [GLOSSARY.md](../GLOSSARY.md).
- **Client triggers:** app boot sync when signed in; `window` `online` → `syncNow`; manual **Sync now**; local mutate → `schedule()`; peer `BroadcastChannel` store-changed → rehydrate. `visibilitychange` to visible and `pageshow` queue a quiet pull. `visibilitychange` to hidden and `pagehide` flush when status is `pending` or `error`. A window that stays focused does not pull (NEXT_PLAN Phase C). `syncNow` order: `flushPendingBlobUploads()` → `pushPull` → merge/reproject.
- **Merge:** shared change history always merges (deletes included). Independent Automerge roots are not merged; the richer doc is kept, and a tie keeps the hub. `BEGIN IMMEDIATE` wraps read-merge-save.
- **Multi-tab (same browser):** each tab holds its own in-memory Automerge. After persist, `BroadcastChannel("tusk2")` posts `{ type: "store-changed" }`; peers reload Automerge from IndexedDB, reproject, and `emit()`. A window that stays focused still does not pull from the hub (Phase C).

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
| `/organize` | Tag/category library (list + create + rename + soft-delete) |
| `/auth` | Sign in / account / devices |

Shell chrome (all routes): `AppHeader` + `AppFooter` (`Tusk2 v{APP_VERSION}` from `packages/shared`; SyncChip dialog for API/topology detail).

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
3. Bytes stored in IndexedDB pending queue when offline (or if upload fails); flushed on `syncNow` via `PUT /blobs/:hash` **before** CRDT pushPull.
4. `PUT` headers: `Authorization`, `Content-Type`, `x-file-name` (URI-encoded). **CORS must allow `x-file-name`** or the browser never inserts into `blobs` / volume while task meta still syncs.
5. Server: MIME allowlist + magic-byte sniff → write `BLOB_PATH/<hash>` + UPSERT `blobs` table; preview via authenticated GET → object URL.
6. Delete task (client) clears that task’s pending hashes so reconnect does not upload orphans. **Server blob GC** after task delete is deferred (MVP leaves orphan files; see NEXT_PLAN Phase C).
7. UI: `TaskSheet` attach/remove/preview (see PROGRESS). Verify: `scripts/verify-task-images.mjs`, `scripts/verify-offline-client-sim.mjs`.

**Phase D (planned):** optional client pipeline insert **before step 2**:
`validate → Web Worker (resize + WebP encode) → choose smaller of output vs original → sha256(final) → pending + Automerge meta → PUT`.  
Invariant: meta hash always matches queued/uploaded bytes. Server remains validator only (no server-side re-encode as primary path). Grill locks: [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase D.

## 11. PWA / offline

- **Scenario A (required):** local-first offline via Automerge + IndexedDB — no install/manifest required. See [PWA_QA.md](../planning/PWA_QA.md).
- **Scenario B (optional gate):** `vite-plugin-pwa` precache shell; NetworkOnly for API/blob hosts. Prefer prod-like build (Vite dev often has no SW).
- Data layer is Automerge + IndexedDB, not Cache API JSON.
- Install prompt / shortcut / standalone / manifest polish → [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase D.
- Offline fonts: `@fontsource-variable` WOFF2 files are not in workbox `globPatterns` today (`js,css,html,ico,svg,wasm,png`). Flight mode after SW precache can fall back to system fonts. Precache `woff2`/`woff` in Phase D; keep `/trpc`/`/blobs` NetworkOnly.
- Deploy updates: `registerType: autoUpdate` refreshes silently. Phase D adds an explicit reload affordance when hashed assets change.
- Perf (adapted PRPL): lazy secondary routes, optional hover prefetch, shell precache only — Phase D; skip HTTP/2 Push.

## 12. Docker Compose

| File | Role |
|------|------|
| `docker-compose.dev.yml` | Bun watch API + Vite `:5173`; named volumes for SQLite/blobs/node_modules |
| `docker-compose.yml` | Built API image + nginx web `:8080` |

Smoke: `./scripts/smoke-compose.sh` (API_URL / WEB_URL overridable) — health, auth, tasks.list, web, **blob PUT/GET**, **CORS `x-file-name`**.  
Image/sync verify: `bun ./scripts/verify-task-images.mjs` · `bun ./scripts/verify-offline-client-sim.mjs` · `bun ./scripts/verify-sync-matrix.mjs`.

## 13. Logging

- pino JSON; redact secrets; no task bodies/blob bytes.
- `docker compose -f docker-compose.dev.yml logs -f api`

## 14. Deferred (see [NEXT_PLAN.md](../planning/NEXT_PLAN.md))

Phased backlog (do not pull into MVP casually):

| Phase | Focus |
|-------|--------|
| **A** FE | BroadcastChannel, first-sync splash, and soft toast shipped. Sync-on-focus shipped. TaskSheet Option A width + description URL wrap shipped (0.1.2) |
| **B** BE (+ FE auth UI) | Rate limits, CSP/headers, password change, per-device revoke |
| **C** BE+FE | Incremental/WS sync, tombstone GC, optional client OPFS SQLite |
| **D** FE | Migrate `@tusk2/ui` → shell UI; TanStack Table adopt-or-drop; PWA install; offline font precache; SW update prompt; adapted PRPL; client WebP worker (Organize CRUD shipped) |
| **E** Product gate | Topology C / multi-user (new Grill required) |

## 15. Scalability notes

- One SQLite writer per API process.
- Sync doc per user.
- Topology C / Postgres deferred (NEXT_PLAN Phase E).

## 16. Implementation checklist

- [x] Monorepo scaffold
- [x] Shared Zod + OpenAPI path
- [x] Auth + device table + logout/devices UI
- [x] Automerge persist + HTTP sync path (first-sync adopt-client)
- [x] Projection writer + datatable (local + server) + tag/category filters
- [x] Blob UI pipeline (attach/preview + pending flush + CORS `x-file-name`)
- [x] Compose dev health + smoke script (incl. blobs + CORS)
- [x] Automated verify: task CRUD + images + offline pending flush
- [x] Tasks UX: single datatable card, progressive filters, row ⋯ menu, status/progress visuals
- [x] Task Sheet: one surface for detail ↔ edit ↔ create (no dual drawers)
- [x] TaskSheet width + description wrap — full-width below `md`, half viewport from `md`; long URLs wrap (0.1.2)
- [x] Two-browser sync acceptance — production two-device pass recorded 2026-12-17 in ACCEPTANCE_SYNC; automated image path PASS
- [x] Offline QA Scenario A — manual PASS on prod 2026-12-16; Scenario B optional still open; install → Phase D
- [ ] Multi-tab live list (BroadcastChannel) — NEXT_PLAN Phase A
- [x] Sync-on-focus quiet pull + pagehide flush — `sync-lifecycle.ts` (a window that never blurs is still Phase C)
- [ ] Prod-like compose smoke gate + CSP — ops / NEXT_PLAN Phase B
