# Acceptance — two-browser CRDT sync

**Goal:** Prove Topology B multi-device merge without a manual conflict UI.  
**Status:** Checklist ready for manual run (2026-12-09). Record results in the table at the bottom when executed.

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

## Result log

| Date | Operator | Result | Notes |
|------|----------|--------|-------|
| 2026-12-09 | (pending manual) | — | Automate later via Playwright dual-context if desired |

## Same-browser two tabs (known MVP limit)

Creating a task in **tab A** does **not** auto-update **tab B** until Sync now / reload. That is expected today (separate in-memory stores).  
Target fix: [NEXT_PLAN.md](./NEXT_PLAN.md) — multi-tab BroadcastChannel + optional sync-on-focus; extend this checklist when shipped.

## Out of scope here

- WebSocket / Automerge sync-protocol (see [NEXT_PLAN.md](./NEXT_PLAN.md))
- Multi-tab live updates without Sync now (NEXT_PLAN)
- Topology C multi-user
