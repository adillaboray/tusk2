---
name: tusk2-local-first
description: Enforces Tusk2 local-first rules for Automerge CRDT, projections, offline UX, and blob metadata. Use when working on sync, offline, PWA data, CRDT, projections, or conflict merge.
---

# Tusk2 Local-First

## Rules

1. **Writes go to Automerge first** (local), then project to the local projection store, then sync when online.
2. **Datatable reads projections only** — never scan Automerge history for lists.
3. **Server SQLite is sync hub + auth + replica**, not the browser offline primary.
4. **Blobs are not CRDT payloads** — store `{hash, name, mime, size}` only on the task.
5. Sync requires authenticated device session; local edits must work while sync is `pending` or `error`.
6. **Boot must mount UI even if local init fails** (toast/error — no blank page).

## Projection stores

| Side | Store |
|------|-------|
| Client (MVP) | IndexedDB via `idb-keyval` (`apps/web/src/lib/local-db.ts`) |
| Server | SQLite WAL projections |
| Future | Optional client OPFS SQLite if Vite/WASM path is reliable |

## Progress / task fields

- `status`: `todo` | `doing` | `done`
- `progress`: optional 0–100
- Tags: many-to-many via IDs; category: optional single ID

## Attachments

- jpeg/png/webp; ≤5MB; ≤10 per task
- Content-addressed storage; meta in Automerge; bytes via blob API
- Client: `apps/web/src/lib/blobs.ts` (hash, pending IDB queue, flush on sync)
- `syncNow` **must** `flushPendingBlobUploads()` before `sync.pushPull`
- Delete task clears that task’s pending hashes (no orphan upload)
- UI: `TaskSheet` attach/preview (see PROGRESS)
- Verify: `scripts/verify-task-images.mjs`, `scripts/verify-offline-client-sim.mjs`
- **Phase D (do not implement casually):** client WebP via Web Worker **before** hash — meta/pending/PUT must use final bytes only (NEXT_PLAN Phase D Grill locks)

## Sync (server)

- First sync for a user: **adopt** client Automerge bytes — never merge with a virgin `Automerge.from()` empty doc (drops tasks).
- A **new device** with no local edits must **adopt the server doc** (do not merge its virgin root). Same on the client when importing the hub reply.
- **Shared change history always `Automerge.merge`.** A lower live-task count is a delete, not a failed merge. Do not pick a winner by task count when any change hash is shared.
- **Independent roots** (no shared change hash): do not merge. Keep the richer doc. On a tie the hub keeps its doc and the importing device adopts the hub reply (`resolveDoc` tie).
- `mergeClientDoc` holds `BEGIN IMMEDIATE` across read-merge-save. `PRAGMA busy_timeout` is set so the second writer waits.
- `rehydrateMissingTasks` / `ensureDocIncludesLocalTasks` insert projection rows whose ids are **absent**. A `deleted` tombstone must not be cleared.
- Task edits assign changed fields only. Replacing the whole task object makes concurrent fields last-writer-wins.

## Sync (client triggers)

- Boot, `online`, local write, **Sync now**
- `visibilitychange` → visible, and `pageshow`: quiet `syncNow` (sync-on-focus)
- `visibilitychange` → hidden, and `pagehide`: `syncNow` only when status is `pending` or `error` (flush before the phone freezes)
- A window that **stays focused** does not pull. Live refresh beside an open peer is Phase C, not a hole in sync-on-focus
- Verify: `bun ./scripts/verify-sync-matrix.mjs` (D1–D13 data plane, C2/C3/C6/C7 lifecycle). Bundle marker `SYNC_WIRE` = `tusk2-sync-focus-4`

## UX

- Show sync chip: `synced` | `pending` | `error` | `offline`
- Do not block editors on sync lag; toast on hard failures

## Deferred (do not implement casually)

See [docs/planning/NEXT_PLAN.md](../../../docs/planning/NEXT_PLAN.md):

- Multi-tab BroadcastChannel + IDB rehydrate. Sync-on-focus and pagehide flush are shipped; optional toast/row highlight is not
- Live pull while the window stays focused → Phase C
- First-sync splash (Phase A): block create/edit only while a virgin signed-in device adopts the server doc; later sync stays non-blocking
- Client OPFS/SQLite, WS sync-protocol, Topology C, Shadcn sprawl

**Note:** Two tabs in one browser still need Sync now or a reload. That is the missing BroadcastChannel, not a CRDT bug.

## Anti-patterns

- Dual-writing REST task rows and CRDT without projection bridge
- Putting image bytes inside Automerge
- Using Cache API as the task database
- Assuming Docker SQLite path is available in the browser
- Importing `sql.js` default ESM under Vite without a proven loader
- Preferring server `tasks.list` over local projections when online (online-first regression)
- First-sync `merge(Automerge.from(empty), clientDoc)` — use adopt-client instead
- Choosing a merge winner by live-task count when the documents share history (drops deletes and concurrent fields)
- Rehydrating a projection row over a `deleted` tombstone
- Omitting `x-file-name` from API CORS `allowHeaders` (browser PUT never reaches `blobs`)
