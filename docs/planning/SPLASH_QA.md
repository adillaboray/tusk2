# First-sync splash QA — Tusk2 web

**Status:** Manual checklist for the Phase A first-sync splash (shipped 2026-12-27, product **0.1.3**)  
**App:** `apps/web` · gate in `first-sync.ts` / `first-sync-gate.ts` · overlay `first-sync-splash.tsx`  
**Related:** [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) · [PWA_QA.md](./PWA_QA.md) · [NEXT_PLAN.md](./NEXT_PLAN.md)

The splash is **not** a general loading screen. It appears only while a **signed-in, online, virgin** browser adopts the account Automerge document. After that first persist, later boots must skip it.

Automated companion (no browser): `bun ./scripts/verify-phase-a.mjs` covers the gate timeout. This doc is the manual pass.

---

## When the splash should appear

All of these must be true:

1. A session exists (signed in).
2. `navigator.onLine` is true.
3. IndexedDB has **no** persisted Automerge doc (`tusk2.automerge.doc`).
4. The in-memory doc is still virgin (no Automerge history and no live tasks).

Visible UI while it is up:

- Overlay copy: **Loading your tasks…**
- Four skeleton rows
- `role="status"`, `aria-busy="true"`, `aria-live="polite"`
- Header **New task** is disabled
- Create stays blocked until the splash dismisses

Dismiss when any of these happens:

- Sync status becomes `synced`, `error`, or `offline`
- Boot `syncNow` finishes and status is not `pending`
- **8 second** timeout (UI must not stay locked)

---

## Prep

Use a healthy Compose stack unless a scenario says otherwise.

| Item | Value |
|------|--------|
| Web | `http://localhost:5173` |
| API | `http://localhost:3001/health` → 200 |
| Account A | Existing account that already has tasks |
| Distinctive task | Create **Splash source task** on Account A and wait until the chip is `synced` |
| Virgin browser | Chrome Incognito / Firefox Private, **or** a profile whose site data for this origin was cleared |
| Other tabs | Close every other Tusk2 tab on that origin before a virgin run. A leftover tab can rewrite IndexedDB |

### Make a virgin browser

**Preferred:** open a private window and go to `http://localhost:5173`.

**Same profile:** DevTools → Application → Storage → **Clear site data**, then close every Tusk2 tab and open a fresh one.

Do **not** reuse a normal window that already opened Tusk2. That profile has a persisted doc, so the splash correctly stays hidden.

Sign out does **not** delete the Automerge doc. Signing back in on the same browser is a returning-device case, not a virgin case.

---

## Scenarios

Run S1–S6 as the required pass. S7–S12 are the dismiss / a11y / lock checks.

### S1 — New device adopts an account that already has tasks (required)

1. On a normal window, sign in as Account A, create **Splash source task**, wait for `synced`.
2. Open a **virgin** private window, same origin.
3. Confirm the signed-out Tasks page has **no** splash. You may create a local task here; if you do, this window is no longer virgin — start a fresh private window.
4. Sign in as Account A.
5. Watch the splash: **Loading your tasks…**
6. After it dismisses, the list must include **Splash source task**.
7. **New task** works again.

**Pass:** splash appears after sign-in, then the account list is visible. Create is blocked only while the splash is up.

### S2 — Brand-new account on a virgin browser (required)

1. Open a fresh virgin private window.
2. Register a new account (password ≥ 12 characters).
3. Splash may flash while the first sync runs.
4. After dismiss, the list is empty (or shows only tasks created after the splash).
5. Reload the page while still signed in.

**Pass:** splash does **not** return on reload, even if the account still has zero tasks.

### S3 — Signed-out local CRUD (required)

1. Open a virgin private window, stay signed out.
2. Confirm there is **no** splash.
3. Create, edit, and delete a local task.

**Pass:** no splash; signed-out CRUD works.

### S4 — Returning browser with a persisted doc (required)

1. Use the normal window from S1 (already signed in, already synced).
2. Reload `/`.

**Pass:** no splash; the existing list paints immediately.

### S5 — Sign out, then sign in on the same browser (required)

1. On the S1 normal window, sign out.
2. Confirm Tasks still shows local rows and **no** splash.
3. Sign in again as Account A.

**Pass:** no splash. This browser already has a persisted doc.

### S6 — Empty-account reload after first persist (required)

This is the regression for “splash comes back when the account has zero live tasks”.

1. Complete S2 (new account, first sync done, persisted doc exists).
2. Delete every live task if any exist, wait for `synced`.
3. Reload while signed in.

**Pass:** no splash. Zero tasks is not the same as a virgin device.

### S7 — Offline boot on a virgin signed-in device

1. Virgin private window, sign in while online long enough to save the session, then sign out **without** creating tasks if you need the store to stay virgin. Easier path: in a virgin window, sign in, then immediately DevTools → Network → **Offline** and reload.
2. If the session survived and the store is still virgin, boot offline.

**Pass:** no splash lock. Local UI mounts. Chip is `offline`.

If the first online sign-in already persisted a doc, this scenario becomes S4. Record that and use a fresh virgin window.

### S8 — Go offline while the splash is up

1. Start S1 in a virgin window.
2. As soon as **Loading your tasks…** appears, set Network → **Offline**.

**Pass:** splash dismisses. UI is usable. Chip is `offline`. No blank page.

### S9 — Sync error during first adopt

1. Start S1 in a virgin window.
2. While the splash is up, stop the API (`docker compose -f docker-compose.dev.yml stop api`) **or** block `localhost:3001`.
3. Wait for the error toast / chip `error`.
4. Start the API again.

**Pass:** splash dismisses on error. Header and Tasks stay usable. After the API is back, **Sync now** can adopt the account list.

### S10 — Slow first sync hits the 8s timeout

1. DevTools → Network → Slow 3G (or throttle until first `sync.pushPull` takes more than 8 seconds).
2. Virgin window, sign in as Account A.

**Pass:** splash dismisses by ~8 seconds even if sync is still pending. The page is not blank. When sync later finishes, the list matches the account.

### S11 — Create is blocked only during the splash

1. During S1, while **Loading your tasks…** is visible, try header **New task**.
2. After dismiss, create **After splash task**.

**Pass:** New task is disabled during the splash. After dismiss, create works and the new row appears.

### S12 — Reduced motion and semantics

1. Enable `prefers-reduced-motion` (OS setting, or DevTools → Rendering → Emulate CSS media feature `prefers-reduced-motion: reduce`).
2. Repeat S1.
3. Inspect the overlay: `role="status"`, `aria-busy="true"`, text **Loading your tasks…**.

**Pass:** splash still appears and dismisses. Pulse animation is effectively off. Screen reader can read the status text.

---

## Pass criteria

| ID | Check | Pass? |
|----|--------|-------|
| S1 | Virgin sign-in shows splash, then account tasks | |
| S2 | New account splash (if any) does not return on reload | |
| S3 | Signed-out virgin window has no splash; CRUD works | |
| S4 | Returning signed-in reload has no splash | |
| S5 | Sign out / sign in on same browser has no splash | |
| S6 | Empty account reload after persist has no splash | |
| S7 | Offline virgin boot does not lock the UI | |
| S8 | Going offline dismisses an in-flight splash | |
| S9 | Sync error dismisses splash; UI stays usable | |
| S10 | 8s timeout dismisses splash | |
| S11 | New task blocked only while splash is up | |
| S12 | `aria-busy` + reduced motion | |

Required for a pass: **S1–S6** all Pass. S7–S12 should be recorded; fail any of them if the UI stays blank or create stays blocked after dismiss.

---

## Result log

| Date | Operator | Env | Result | Notes |
|------|----------|-----|--------|-------|
| 2026-12-27 | agent | localhost Compose | partial | Two-tab + signed-in reload checked. Virgin splash S1–S2 not re-run in browser after the persist-doc fix |
| | | | pending | Manual S1–S12 |
