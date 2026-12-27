# Offline / PWA QA — Tusk2 web

**Status:** Scenario A + B checklist (Scenario A prod PASS 2026-12-16; Scenario B still optional)  
**App:** `apps/web` · Automerge + IndexedDB · `vite-plugin-pwa` (SW for Scenario B)  
**Out of scope for this gate:** install prompt, Add to Home Screen, shortcut icon, standalone window, manifest polish, offline font precache, SW update prompt → [NEXT_PLAN.md](./NEXT_PLAN.md) Phase D

HTTPS is **not** required on `http://localhost` / `127.0.0.1` (secure context). LAN IP (`http://192.168.x.x`) needs HTTPS for Service Worker.

---

## Two scenarios

| | **A — Local-first offline** | **B — PWA shell offline** |
|--|-----------------------------|---------------------------|
| **Goal** | CRUD works when network is down | Reload still mounts UI from SW precache |
| **Needs SW?** | No | Yes (SW *controlling*) |
| **Needs manifest / install?** | No | No (for this gate) |
| **Where to run** | Dev Compose (`:5173`) OK | Prefer **prod-like build** / preview (Vite **dev** often has no SW — no `devOptions.enabled`) |
| **Priority** | **Required** for MVP offline story | Optional hardening of shell; record if run |

---

## Scenario A — Local-first offline (required)

Proves Automerge + IndexedDB + sync chip, **without** installing the app.

### Steps

1. Open `http://localhost:5173` online once (session optional; both signed-in and signed-out matter).
2. DevTools → Network → **Offline** (or block API). Do **not** require Application → Install.
3. Create / edit / delete a task → list updates (local projections).
4. Sync chip → `offline`; **Sync now** must **not** flip to false `synced`.
5. Signed out + offline: local CRUD still works.
6. Signed in + offline: local CRUD works; go online → sync (or wait for `online` → `syncNow`). Hiding the page flushes a `pending` or `error` sync. Showing it again pulls.
7. Optional hard refresh while online: UI must not stay blank if IDB init fails (toast only).

### Offline images (contract)

Client: `apps/web/src/lib/blobs.ts` + `crdt-store.ts`

1. Offline attach → bytes in IndexedDB pending queue; meta on task in Automerge.
2. Offline `syncNow` no-ops; pending preserved.
3. Online / `online` event → `syncNow` **flushes blobs first**, then `sync.pushPull`.
4. Delete task offline clears that task’s pending hashes (no orphan upload on reconnect).

Automated (no browser): `bun ./scripts/verify-offline-client-sim.mjs`.

### Pass criteria (A)

| Check | Pass? |
|-------|-------|
| Offline CRUD updates list | |
| Sync chip `offline`; no false `synced` | |
| Signed-out offline CRUD | |
| Signed-in offline CRUD + flush/sync when back online | |
| Offline-sim script PASS (or manual image pending flush) | |

---

## Scenario B — PWA shell offline (optional for MVP gate)

Proves service worker precache of the **app shell** and NetworkOnly for private API/blobs. **Skip** install UI, shortcut, and manifest field checks.

### Preconditions

- SW registered and **controlling** (Application → Service Workers).
- Use prod-like web (`docker compose` / `vite preview`), not hot Vite alone, unless SW is explicitly enabled in dev.

### Steps

1. Load app online once so SW activates and shell is precached.
2. Confirm SW controlling.
3. Network → Offline → **Reload** → UI still mounts (shell from Cache).
4. Application → Cache Storage: **no** `/trpc` or `/blobs` private JSON/binary.
5. Back online + signed in: sync still hits **network** (Network panel), not Cache API for API/blobs.

### Pass criteria (B)

| Check | Pass? |
|-------|-------|
| Offline reload mounts UI (SW precache) | |
| No private `/trpc` or `/blobs` in Cache Storage | |
| Authed sync uses network | |

### Config reference (B)

| Item | Expected |
|------|----------|
| Register | `registerType: autoUpdate` |
| Precache | Shell assets (`js/css/html/svg/wasm/…`) |
| API / blobs | **NetworkOnly** |
| Data store | Automerge + IndexedDB — **not** SW JSON cache |

---

## Deferred (not this QA gate)

Record / polish later — [NEXT_PLAN.md](./NEXT_PLAN.md) **Phase D**:

### PWA installability

- Install prompt / “Add to Home Screen”
- Shortcut icon & home-screen branding
- Standalone `display` UX validation
- Manifest completeness (icons sizes, screenshots, `maskable`, etc.)
- Suppressing or customizing browser install UI if product wants zero install chrome

### Offline fonts

- Precache Instrument Sans + Geist Mono (`woff2` / `woff`) so flight-mode reload keeps product typography
- Keep `/trpc` / `/blobs` NetworkOnly
- Validate on a prod-like build with SW controlling

### Deploy update prompt

- After a web deploy with new hashed assets, show a non-blocking reload affordance
- Silent `autoUpdate` alone is not enough for this Phase D item

### Perf — adapted PRPL (local-first)

- Lazy-load secondary routes (`/organize`, `/auth`); keep Tasks landing eager unless measured otherwise
- Optional nav-hover route prefetch (TanStack); no online-first `tasks.list` prefetch as source of truth
- Keep SW shell precache; never Cache API for `/trpc` / `/blobs`
- Skip HTTP/2 Push / aggressive early hints; measure bundle before Automerge/WASM defer

### Media — client WebP worker

- JPEG/PNG → WebP in Web Worker before hash/pending/CRDT (Grill locks in NEXT_PLAN Phase D)
- Offline queue stores **final** bytes only; server remains validator
- Not part of Scenario A/B MVP gate

---

## Known limits (MVP)

- **Fonts offline (until Phase D):** `@fontsource` WOFF2 files are not in workbox `globPatterns` today — flight mode may show system fonts while CRUD still works.
- **Deploy updates (until Phase D):** `registerType: autoUpdate` does not show a reload prompt when `APP_VERSION` / asset hashes change.
- First visit **requires** network to download shell (classic PWA / first load).
- Images need pending local bytes or a successful blob upload before remote preview.
- Task delete does **not** delete server blob files (orphan blob GC → NEXT_PLAN Phase C).
- **Multi-tab same browser:** shipped 2026-12-27 — tab B rehydrates after tab A writes (`BroadcastChannel`). A window that stays focused beside another device still waits for Phase C.
- **First-sync splash:** manual virgin-device checklist is [SPLASH_QA.md](./SPLASH_QA.md). Signed-out CRUD and a returning browser with a persisted doc must not show the splash.

---

## Result log

| Date | Scenario | Browser / env | Result | Notes |
|------|----------|---------------|--------|-------|
| 2026-12-09 | — | — | pending | Legacy checklist |
| 2026-12-11 | A (script) | n/a | **PASS** | `verify-offline-client-sim.mjs` |
| 2026-12-16 | A (script) | prod API | **PASS** | `verify-offline-client-sim.mjs` @ `tusk2-api.adillaboray.my.id` |
| 2026-12-16 | A (manual) signed-in | Chrome, prod HTTPS | **PASS** | Offline CRUD + sync chip; [PWA-PROD-MANUAL.md](../ops/PWA-PROD-MANUAL.md) |
| 2026-12-16 | A (manual) signed-out | Chrome, prod HTTPS | **PASS** | Offline CRUD OK; login offline fails (network required) — toast `Failed to fetch` → Phase D auth UX |
| | B (manual) | prod compose web | pending | Same doc, Scenario B |
