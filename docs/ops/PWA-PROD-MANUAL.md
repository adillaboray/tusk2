# PWA manual QA — production (`tusk2.adillaboray.my.id`)

Run after HTTPS deploy is live. Parent spec: [PWA_QA.md](../planning/PWA_QA.md).

**App URL:** `https://tusk2.adillaboray.my.id`  
**API (for Network filter):** `tusk2-api.adillaboray.my.id`

Record results in the table at the bottom and tick [PRODUCTION-DEPLOY-CHECKLIST.md](./PRODUCTION-DEPLOY-CHECKLIST.md) Phase 6 PWA item.

---

## Scenario A — Local-first offline (required)

No install / no service worker required. Proves IndexedDB + Automerge + sync chip.

### A1 — Signed in

1. Open **`https://tusk2.adillaboray.my.id`** while **online**; sign in with your prod account.
2. Wait until header **Sync** chip shows **synced** (or idle after first sync).
3. **Chrome/Edge DevTools** (F12) → **Network** tab → throttle dropdown → **Offline**.
4. **New task** (header `+` / “New task”) → fill title → save → task appears in list.
5. Open task → change title or status → save → list updates.
6. Check **Sync** chip → must show **offline** (not “synced”).
7. Click **Sync now** (if visible) → must **not** show success **synced** while still offline.
8. Network → **No throttling** (back **online**).
9. Within ~few seconds chip → **synced**; new/edited task still visible.
10. Optional: second browser/device → same account → **Sync now** → see the task (Phase 7).

| Check | Pass? |
|-------|-------|
| Offline create task | ☑ 2026-12-16 |
| Offline edit task | ☑ 2026-12-16 |
| Sync chip `offline` when network offline | ☑ |
| No false `synced` while offline | ☑ |
| Online again → sync / task persists | ☑ |

### A2 — Signed out (optional but recommended)

1. Sign out (header account menu).
2. Network → **Offline**.
3. Create or edit a task locally → list still updates.
4. Sync chip **offline**; no false synced.
5. Back online (optional sign-in + sync).

| Check | Pass? |
|-------|-------|
| Signed-out offline CRUD | ☑ 2026-12-16 |

**Note:** Sign-in / Register while still offline **will fail** (server auth required). Raw browser toast `Failed to fetch` is expected today; friendlier copy tracked in [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase D — not a Scenario A failure.

### A3 — Offline image (optional)

1. Signed in, online: attach a small **PNG/JPEG** to a task → wait sync.
2. Network → **Offline** → new task with image attach → meta visible in UI.
3. Back online → **Sync now** → image still viewable (blob flush).

Automated equivalent already PASS on prod: `bun ./scripts/verify-offline-client-sim.mjs`.

---

## Scenario B — PWA shell offline (optional)

Prod Docker build includes `vite-plugin-pwa` + SW.

1. Load **`https://tusk2.adillaboray.my.id`** online once (signed in OK).
2. DevTools → **Application** → **Service Workers** → confirm SW **activated and running** (may take second visit).
3. Network → **Offline** → **hard reload** (Ctrl+Shift+R).
4. UI shell should still load (not blank browser error page).
5. Application → **Cache Storage** → inspect caches → **no** cached `/trpc` or `/blobs` responses.
6. Network → online → signed in → **Sync now** → requests go to **network** (not `(from ServiceWorker)` for API).

| Check | Pass? |
|-------|-------|
| Offline reload shows app shell | ☐ |
| No private API/blob in Cache Storage | ☐ |
| Sync uses network when online | ☐ |

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Tasks don’t save offline | Hard refresh once online; check Console for IDB errors |
| Stuck “synced” while offline | Bug — note browser + steps; chip should read offline |
| SW missing on first visit | Normal; reload once online |
| API calls fail while testing | Ensure throttle is **Offline**, not “Slow 3G” only |

---

## Result log (fill in)

| Date | Scenario | Browser | Result | Tester |
|------|----------|---------|--------|--------|
| 2026-12-16 | A signed-in | Chrome, prod | **PASS** | manual |
| 2026-12-16 | A signed-out | Chrome, prod | **PASS** | offline CRUD OK; login offline = expected network error |
| | B shell | | pending | |

When Scenario A signed-in passes, update checklist Phase 6 PWA checkbox and [PWA_QA.md](../planning/PWA_QA.md) result table.