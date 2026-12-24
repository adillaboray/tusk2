# Acceptance — two-browser CRDT sync

**Goal:** Prove Topology B multi-device merge without a manual conflict UI.  
**Status:** Production two-device pass recorded 2026-12-17 (C1, C3, delete, C6). Automated image/sync path covered by `scripts/verify-task-images.mjs` + `scripts/verify-offline-client-sim.mjs` (2026-12-11) and `scripts/verify-sync-matrix.mjs` (2026-12-17). The original two-browser pass-criteria table below is still blank; the production log is the recorded run.

## Preconditions

- `docker compose -f docker-compose.dev.yml up -d` healthy  
- Web `http://localhost:5173` · API `http://localhost:3001/health` → 200  
- One account (register once)

## Steps

### Browser A (profile 1)

1. Open `/auth`, register or sign in.
2. Create tag `sync-a`, category `work`.
3. Create task **Alpha** (status todo, progress 0, assign tag + category). Optional: attach a small PNG.
4. Confirm header sync chip reaches `synced` (or click **Sync now**).
5. Go offline (DevTools → Network → Offline) **or** leave online and skip to Browser B after sync.

### Browser B (profile 2 / private window)

1. Open `/auth`, sign in with the **same** account (new device row expected under Account → Devices).
2. Click **Sync now**; task **Alpha** should appear with tag/category (and image if uploaded).
3. Edit **Alpha**: set status `doing`, progress `40`, change title to **Alpha-B**.
4. Sync now → `synced`.

### Browser A again

1. Go online if offline; **Sync now**.
2. Expect merged task: title/status/progress from B (or CRDT field merge), local-only fields preserved where not overwritten.
3. Edit description only on A → Sync → pull on B → description present on B.

### Auth / devices

1. On A open **Account** (header email link): see both devices.
2. **Sign out this device** on A → sync requires sign-in again; local tasks still readable.
3. On B, **Sign out all devices** → B session cleared; A’s refresh should fail until re-login.

## Pass criteria

| Check | Pass? |
|-------|-------|
| Same account, two devices listed | |
| Offline create on A appears on B after sync | |
| Concurrent field edits merge without conflict UI | |
| Unauthenticated sync rejected (sync stays offline/error with toast) | |
| Attachments meta syncs; image loads when blob uploaded | |
| Logout / logout-all behave as above | |

## Automated companions (API / contract)

Run against a healthy Compose stack (does **not** replace the two-browser table above):

```bash
bun ./scripts/verify-task-images.mjs
bun ./scripts/verify-offline-client-sim.mjs
bun ./scripts/verify-sync-matrix.mjs
./scripts/smoke-compose.sh   # includes PUT/GET /blobs/:hash + CORS x-file-name
```

| Script | Covers |
|--------|--------|
| `verify-task-images.mjs` | Create/update/delete with attachments; meta-before-bytes offline-sim; blob row+file; CORS |
| `verify-offline-client-sim.mjs` | Pending IDB-style queue → flush → sync; offline delete clears pending |
| `verify-sync-matrix.mjs` | D1–D13 merge, delete, concurrent fields, hub write lock; C2/C3/C6/C7 focus lifecycle (no browser) |
| `smoke-compose.sh` | Health, auth, tasks.list, web, blob upload/download, CORS allow-headers |

**Server note (2026-12-11):** first `sync.pushPull` for a user **adopts** the client Automerge doc (does not merge with a virgin `Automerge.from()` empty doc). Shared-history merges remain for later syncs.

## Result log

| Date | Operator | Result | Notes |
|------|----------|--------|-------|
| 2026-12-09 | (pending manual) | — | Two-browser still manual |
| 2026-12-11 | agent | **PASS** (automated) | verify-task-images + offline-sim + smoke (blob/CORS); first-sync adopt-client fix |
| 2026-12-17 | agent | **PASS** (automated matrix) | `verify-sync-matrix.mjs` D1–D13 + C2/C3/C6/C7 |
| 2026-12-17 | operator | **PASS** (production, two devices) | Bundle `tusk2-sync-focus-4`. C1, C3, delete, C6 pass. C2 pass as the known limit: a desktop that stays in front does not pull (Phase C) |

## Phone edit, desktop already open

Automated by `scripts/verify-sync-matrix.mjs`. Production two-device pass recorded 2026-12-17.

| ID | What you do | Pass when |
|----|-------------|-----------|
| C1 | Edit on desktop until the chip is `synced`, then cold-open the phone | Phone shows the edit after boot sync |
| C3 | Edit on the phone until `synced`, leave the desktop, then focus that window again | Desktop list matches without Sync now |
| C5 | Same edit, then **Sync now** on the desktop | Row matches. If it does not, the push or the merge failed, not the focus listener |
| C6 | Save on the phone and lock it before the chip leaves `pending` | After the phone is opened again, the hub has the edit and the desktop can pull it |
| C2 | Both screens stay in the foreground the whole time | **Still open** (Phase C). The desktop does not pull until it blurs, reloads, or you press Sync now |

On both devices `globalThis.__TUSK2_SYNC__` must be `tusk2-sync-focus-4` before judging a production deploy. A tab left open across the deploy is still running the previous bundle.

## Same-browser two tabs (known MVP limit)

Creating a task in **tab A** does **not** auto-update **tab B** until Sync now / reload. That is expected today (separate in-memory stores).  
Sync-on-focus shipped in 0.1.1: returning to a hidden window pulls. Two tabs that both stay visible still need BroadcastChannel.  
Target fix: [NEXT_PLAN.md](./NEXT_PLAN.md) — multi-tab BroadcastChannel; extend this checklist when shipped.

## Out of scope here

- WebSocket / Automerge sync-protocol (see [NEXT_PLAN.md](./NEXT_PLAN.md))
- Multi-tab live updates without Sync now (NEXT_PLAN)
- Topology C multi-user
