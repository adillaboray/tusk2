# PWA / offline QA — Tusk2 web

**Status:** Checklist + config notes (2026-12-09)  
**App:** `apps/web` · `vite-plugin-pwa` · theme zinc preset (`b7kBs9lVD9`, `theme_color` `#18181b`)

## Config expectations

| Item | Expected |
|------|----------|
| Register | `registerType: autoUpdate` |
| Precache | Shell assets (`js/css/html/svg/wasm/…`) |
| API / blobs | **NetworkOnly** (never Cache API for `/trpc`, `/blobs`, API host) |
| Data store | Automerge + IndexedDB — **not** SW JSON cache |
| Manifest | `name` Tusk2, `display: standalone`, `theme_color` |

## Manual QA checklist

### Install / shell

- [ ] Chrome/Edge: Install app (or “Add to Home Screen”)
- [ ] Opens standalone; brand icon + theme color OK
- [ ] Hard refresh still boots (no blank screen if IDB init fails — toast only)

### Offline after first load

1. Load app online once (SW installs).
2. DevTools → Application → Service Workers → confirm controlling.
3. Network → Offline.
4. Reload shell → UI still mounts.
5. Create/edit/delete a task → appears in list (projections).
6. Sync chip → `offline`; **Sync now** stays offline (no false `synced`).
7. Go online → Sync now → `synced` (if signed in).

### Network-only data path

- [ ] Application → Cache Storage: no `/trpc` or `/blobs` JSON/binary entries for private data
- [ ] With SW on, signed-in sync still hits network (Network panel)

### Auth + offline

- [ ] Signed out + offline: local CRUD works
- [ ] Signed in + offline: local CRUD works; pending blob uploads flush on next online sync

## Known limits (MVP)

- First visit **requires** network to download shell (classic PWA).
- Images need either pending local bytes or a successful blob upload before remote preview.
- **Multi-tab same browser:** tab B does not auto-see tab A’s new tasks until Sync now / reload (no BroadcastChannel yet). See [NEXT_PLAN.md](./NEXT_PLAN.md) (multi-tab awareness + sync-on-focus). When fixed, add a QA row: “Tab A create → Tab B list updates without click.”

## Result log

| Date | Browser | Result | Notes |
|------|---------|--------|-------|
| 2026-12-09 | (pending manual) | — | Config verified in `vite.config.ts` |
