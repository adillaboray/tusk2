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
- Later syncs: `Automerge.merge` only when both sides have real edits; if a merge would drop live tasks, keep the richer doc.

## UX

- Show sync chip: `synced` | `pending` | `error` | `offline`
- Do not block editors on sync lag; toast on hard failures

## Deferred (do not implement casually)

See [docs/planning/NEXT_PLAN.md](../../../docs/planning/NEXT_PLAN.md):

- Multi-tab BroadcastChannel + IDB rehydrate; sync-on-focus (quiet pull when the window returns; list updates, optional toast/row highlight). Live refresh while the window stays focused → Phase C
- First-sync splash (Phase A): block create/edit only while a virgin signed-in device adopts the server doc; later sync stays non-blocking
- Client OPFS/SQLite, WS sync-protocol, Topology C, Shadcn sprawl  

**Note:** Two tabs requiring Sync now today is expected MVP behavior, not a CRDT bug.

## Anti-patterns

- Dual-writing REST task rows and CRDT without projection bridge
- Putting image bytes inside Automerge
- Using Cache API as the task database
- Assuming Docker SQLite path is available in the browser
- Importing `sql.js` default ESM under Vite without a proven loader
- Preferring server `tasks.list` over local projections when online (online-first regression)
- First-sync `merge(Automerge.from(empty), clientDoc)` — use adopt-client instead
- Omitting `x-file-name` from API CORS `allowHeaders` (browser PUT never reaches `blobs`)
