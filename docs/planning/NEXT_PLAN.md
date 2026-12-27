# Next plan — post-MVP / phase-2

**Status:** Living phased backlog for work intentionally **not** in the shipped MVP product pass.  
**Updated:** 2026-12-27 (Phase A BroadcastChannel, first-sync splash, soft toast)  
**App version:** **0.1.3** (2026-12-27). Previous tag: **0.1.2** (2026-12-24).
**Related:** [PROGRESS.md](./PROGRESS.md) · [PRD.md](./PRD.md) · [architecture.md](../designs/architecture.md) · [security.md](../designs/security.md) · [ui.md](../designs/ui.md) · [GRILL_SUMMARY.md](./GRILL_SUMMARY.md) · [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) · [PWA_QA.md](./PWA_QA.md) · [SPLASH_QA.md](./SPLASH_QA.md)

Use this doc when prioritizing after MVP product stories are Done. Do **not** pull phases into MVP casually — Grill + Spec Kit first for Topology C or storage/sync protocol changes.

---

## Execution order

```text
A (FE freshness) → B (BE security + FE auth) → D (FE polish, as capacity) → C (sync/storage scale) → E (Topology C gate)
```

**Ops/QA (stay on PROGRESS “now”, not phase epics):**

1. Record [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) two-browser pass  
2. Record [PWA_QA.md](./PWA_QA.md) **Scenario A** (required); Scenario B optional if SW available  
3. Prod-like `docker compose` smoke (overlaps Phase B CSP headers)  
Install / manifest / shortcut / standalone polish → **Phase D** (not MVP offline gate)

---

## Phase A — FE local freshness (highest user pain)

**Side:** Frontend (`apps/web`)  
**Why:** Each tab has its own in-memory Automerge. Sync-on-focus pulls when a signed-in window is shown again, and flushes a pending edit when the page hides. BroadcastChannel (2026-12-27) refreshes other same-origin tabs after a local persist. A save on the phone still does not update a desktop that never leaves the foreground (Phase C).

| Work | Detail | Primary files |
|------|--------|----------------|
| BroadcastChannel | **Shipped 2026-12-27.** After local persist: `BroadcastChannel("tusk2")` `{ type: "store-changed" }`. Peers rehydrate Automerge from IndexedDB, reproject, and `emit()`. | `apps/web/src/lib/store-broadcast.ts`, `doc-store.ts` |
| Soft toast | **Shipped 2026-12-27.** After a quiet pull or another tab changes the list, one non-blocking toast (“Task updated”). The row already shows the new data. Changed rows highlight once; skipped when `prefers-reduced-motion`. | `freshness-notify.ts`, task row |
| Sync-on-focus | **Shipped 2026-12-17.** `visibilitychange` visible and `pageshow` → quiet `syncNow()`. Hidden and `pagehide` flush when status is `pending` or `error`. Does **not** update a window that stays focused (both screens open) — that remains Phase C. | `apps/web/src/lib/sync-lifecycle.ts` |
| First-sync gate | **Shipped 2026-12-27.** Splash only while a **signed-in, online, virgin** device adopts the server doc. Background `syncNow` stays quiet. Dismiss on `synced`, on `error`/`offline`, or after a short timeout so boot never stays blank. Does **not** block later edits or signed-out local CRUD. | `first-sync.ts`, `first-sync-splash.tsx`; shell `skeleton` |
| **TaskSheet width** | **Shipped Option A (2026-12-24).** Detail/edit/create sheet is full-width below `md` and `md:w-1/2 md:max-w-[50vw]` from `md`. Override lives on `task-sheet.tsx` only (`data-[side=right]:…` so `cn()` beats shell `w-3/4` / `sm:max-w-sm`). Long description URLs wrap (`wrap-anywhere`) so the sheet does not scroll sideways. Option B/C stay optional. | `task-sheet.tsx`, [ui.md](../designs/ui.md) |
| Docs | Tick acceptance when done | ACCEPTANCE_SYNC, PWA_QA, PROGRESS, ui.md Task editor row |

### Acceptance

- [x] Tab A creates task → Tab B list updates without Sync now (same profile, same origin)
- [x] Tab A deletes/edits → Tab B reflects after broadcast
- [x] Focus returning to a signed-in window converges with the server without Sync now (phone edit → switch to desktop → row matches). Production pass 2026-12-17 (C1, C3, delete, C6). A window that stays focused is still Phase C (C2)
- [x] That update is visible in the list; a toast or one-row highlight may explain it and must not be the only signal
- [x] New signed-in device shows a splash until the first adopt finishes, then the task list matches the account; creating a task during that splash is not possible
- [x] Splash uses `aria-busy`, one motion at most, and `prefers-reduced-motion`; offline or sync error dismisses it (no blank lock)
- [x] Documented in ACCEPTANCE_SYNC + PWA_QA
- [x] TaskSheet: &lt; `md` full-width; `md+` desktop width matches shipped option **A** (`md:w-1/2 md:max-w-[50vw]`); 375 / 768 / 1024 / 1440 usable; keyboard focus stays in sheet (`tusk2-ui-shadcn`, ui-ux-pro-max)
- [x] TaskSheet description: a long URL wraps inside the sheet; detail/edit do not scroll sideways

### Not sufficient alone

Toast “new tasks — click Sync” without auto-refresh.

### TaskSheet width (desktop / mobile)

**Shipped Option A (2026-12-24).** One `TaskSheet` for `detail` ↔ `edit` ↔ `create`. Below `md` the sheet is full-width; from `md` it is half the viewport (`md:w-1/2 md:max-w-[50vw]`). Width overrides stay on `task-sheet.tsx` and use `data-[side=right]:…` so they beat shell `w-3/4` / `sm:max-w-sm`. Global `sheet.tsx` stays unchanged.

Description text uses `whitespace-pre-wrap wrap-anywhere` plus `min-w-0` / `overflow-x-hidden` on the sheet body, so a long URL wraps instead of scrolling the sheet sideways.

**Later, only if Option A feels tight on real tasks:** Option B (narrow default + expand toggle) or Option C (50% default + expand wide). Keep one sheet; no drag-resize handle; expand control ≥44px with `aria-pressed`.

---

## Phase B — BE security / auth hardening (+ FE auth UI)

**Side:** Backend primary (`apps/api`, nginx); Frontend companion on `/auth`.  
**Why:** [security.md](../designs/security.md) §9–11 still open for rate limits, CSP, password change, IDOR automation.

| Work | Side | Detail |
|------|------|--------|
| Rate limits | BE | auth + sync + blob upload |
| Password change | BE + FE | Invalidates refresh / `revokeAllDevices` (threat T2) |
| Per-device revoke | BE + FE | Beyond logout current / logoutAll; wire on `/auth` |
| CSP + security headers | BE/ops | nginx + API: CSP, `X-Content-Type-Options`, Referrer-Policy, frame ancestors none |
| Env cleanup | BE/docs | Remove or document unused `JWT_REFRESH_SECRET` (refresh is opaque hashed, not JWT) |
| IDOR automation | BE | Smoke/test: User A token cannot read User B projection/blob |

### Acceptance

- [ ] Brute force / flood on login and sync is limited
- [ ] Password change forces re-auth on all devices
- [ ] Single device can be revoked from UI
- [ ] Prod-like web serves CSP / baseline headers
- [ ] Security checklist IDOR row automated or scripted
- [ ] `.env.example` / Compose env match real secrets

---

## Phase C — Sync protocol & storage scale

**Side:** BE + FE  
**Why:** Full-doc HTTP merge is enough for Topology B solo; doc growth and bandwidth need a protocol upgrade later.

| Work | Side | Detail |
|------|------|--------|
| Live pull while focused | BE+FE | Phase A sync-on-focus does not update a window that never blurs. Poll or WebSocket so a desktop left open beside the phone refreshes without Sync now. |
| Incremental sync | BE+FE | Automerge sync messages over HTTP polling or WebSocket; keep CRDT + projection model |
| Doc compaction / tombstone GC | BE (+ FE soft-delete UX) | Soft-deleted tasks/tags/categories don’t bloat forever |
| Orphan blob GC | BE | MVP leaves content-addressed files after task delete / detach; reclaim unreferenced `blobs` rows + volume files |
| Client SQLite / OPFS | FE | Feature-flag swap behind same `TaskListQuery`; only when WASM loader proven (sql.js previously broke Vite boot) |

### Acceptance

- [ ] Sync bandwidth / doc size materially better than full-doc merge under multi-device load
- [ ] Tombstoned entities GC’d under a documented policy
- [ ] Unreferenced blob hashes removed from DB + volume (or documented retention)
- [ ] If OPFS ships: same list contract; no CRDT scan for lists

---

## Phase D — FE product polish / design system

**Side:** Frontend  
**Why:** Dual UI stacks are intentional MVP debt; Organize library UX shipped (list/rename/soft-delete) — still on `@tusk2/ui` forms until migrate.

| Work | Detail |
|------|--------|
| Migrate feature screens | `@tusk2/ui` → `@/components/ui` (base-nova) story-by-story — tasks, Organize, auth forms; do not mix stacks in one tree |
| Auth offline UX | `/auth` when signed out: login/register **require network** (expected). Improve UX only: pre-check `navigator.onLine`, disable Sign in/Register offline, friendly copy instead of raw `Failed to fetch` (prod manual QA 2026-12-16). No offline login queue in MVP. Primary: `apps/web/src/pages/auth.tsx`, optional shared `authErrorMessage()` in `api.ts` |
| Organize CRUD | **Done (2026-12-11)** — list-first card, create, rename, soft-delete + projection cleanup; optional later: strip deleted tag/category IDs from tasks on delete |
| TanStack Table | Adopt `useReactTable` for Tasks **or** remove unused `@tanstack/react-table` dependency |
| Allow-list growth | Extra Shadcn only with user story + PR justification (`tusk2-ui-shadcn`) |
| PWA installability | Manifest polish (icons / maskable / screenshots); install prompt / Add to Home Screen; shortcut icon; standalone UX; optional suppress custom install chrome. **Not** part of [PWA_QA.md](./PWA_QA.md) Scenario A/B MVP gate |
| **PWA offline fonts** | **Gap (prod 0.1.2):** Instrument Sans + Geist Mono ship via `@fontsource-variable/*` in `styles.css`; Vite emits `assets/*.woff2`, but `vite.config.ts` workbox `globPatterns` omit `woff`/`woff2`. Flight mode after SW precache → CSS loads, font files 404 offline → system fallback. Extend precache (e.g. add `woff2`/`woff` to `globPatterns` or explicit `includeAssets`); keep `/trpc`/`/blobs` **NetworkOnly**. Validate: reload offline on prod-like build; typography matches online. Primary: `apps/web/vite.config.ts`, [ui.md](../designs/ui.md) |
| **PWA update prompt** | **Gap (prod 0.1.2):** `registerType: autoUpdate` updates silently — no toast/dialog when a new deploy changes hashed assets; footer `APP_VERSION` alone does not tell users to reload. Add explicit UX: `registerType: 'prompt'` (or keep autoUpdate + `virtual:pwa-register` `onNeedRefresh`) + non-blocking shell toast (“New version — Reload”) with `skipWaiting` + `location.reload()`; respect `prefers-reduced-motion`; toast must not be the only signal if list/data already stale. Document in PWA_QA. Primary: `vite.config.ts`, `main.tsx` / small `pwa-update.tsx` |
| Perf — adapted PRPL | **Not** classic multi-page Push. For Tusk2 (local-first shell): (1) **Render** — keep first paint unblocked (shell before heavy Automerge work where measurable). (2) **Pre-cache** — keep SW shell precache; never cache `/trpc`/`/blobs`. (3) **Lazy-load** — route-split `/organize`, `/auth` (and other non-landing UI); measure before deferring Automerge/WASM. (4) **Prefetch** — optional TanStack route preload on nav hover; no server-list prefetch as source of truth; blob prefetch only for visible/next preview. **Skip** HTTP/2 server push / aggressive early hints. Measure bundle/Lighthouse before splitting. Primary: `router.tsx`, Vite build chunks, `vite-plugin-pwa` workbox |
| Client WebP optimize | **Browser-first** convert JPEG/PNG → WebP in a **Web Worker** (OffscreenCanvas / encoder) **before** SHA-256 + pending queue + Automerge meta. Server stays validator (magic-byte + size), not primary encoder (offline). See pipeline + Grill locks below. Primary: `apps/web/src/lib/blobs.ts`, new worker module, `TaskSheet` “Optimizing…” UX |

### Client WebP — locked Grill decisions (2026-12-11)

| Decision | Lock |
|----------|------|
| Where | Client only as primary path; server does **not** re-encode for sync |
| When vs hash | Convert → **then** `sha256` → meta `{hash,name,mime,size}` → IDB pending → Automerge → `PUT /blobs/:hash` |
| Worker | Yes — keep TaskSheet responsive; feature-detect; fallback keep original jpeg/png/webp |
| Already WebP | Passthrough (optional recompress only if smaller) |
| Resize | Longest edge cap (e.g. 1920) before encode |
| Quality | Lossy ~0.75–0.82; if output ≥ input size, keep original |
| Allowlist | Still jpeg/png/webp in; HEIC/GIF/BMP rejected |
| Filename | Prefer `*.webp` for converted; optional `originalName` later (Zod/schema change if shipped) |
| Dual store | No — one content-addressed blob (final bytes only) |

**Invariant:** CRDT attachment meta always describes the **exact bytes** uploaded / queued (never hash pre-convert then upload post-convert).

### Spec story (draft — Spec Kit before code)

*As a user, when I attach a JPEG/PNG, the app optimizes it to WebP on-device in the background so uploads/sync stay smaller, offline still works, and the UI stays responsive.*

### Acceptance

- [ ] Feature screens on one design stack (or clear remaining migrate backlog)
- [x] Organize supports edit/delete with projection updates (list + rename + soft-delete UI)
- [ ] No orphaned TanStack Table dependency without usage
- [ ] New components documented against allow-list
- [ ] Install / shortcut / standalone / manifest QA documented (extend PWA_QA when shipping)
- [ ] Offline reload (flight mode): Instrument Sans + Geist Mono render from precache — no failed `/assets/*.woff2` when SW controlling (prod-like build)
- [ ] After web deploy with new hashed assets: user sees update affordance (toast or dialog) and can reload to pick up the build; documented in PWA_QA; `autoUpdate`-only silent refresh is not sufficient for this item
- [ ] Landing route stays eager; secondary routes lazy with measured smaller initial JS
- [ ] Prefetch (if any) does not reintroduce online-first list reads or private API caching
- [ ] Documented in architecture / PWA_QA as Phase D perf notes when shipped
- [ ] JPEG/PNG → WebP in worker before hash; meta + pending + PUT use final bytes
- [ ] Offline attach still queues final bytes; flush on `syncNow` unchanged order
- [ ] Encode failure → soft fallback to original allowlisted file + toast
- [ ] Server still rejects hash mismatch / bad magic / oversized **output**
- [ ] Verify script or manual note covers webp-converted upload path
- [ ] Auth page: offline guard + clear toast/copy for sign-in/register (not browser `Failed to fetch`)

---

## Phase E — Topology C (product decision gate)

**Side:** Product + full stack  
**Trigger only:** Explicit product decision to expand beyond single-user account.

Requires **new Grill** + Elephant docs (authz model, CRDT scoping, ACL) before any code. Not scheduled until reopened.

---

## Non-goals unless reopened in Grill

- Postgres / multi-region HA
- Native mobile apps
- Magic-link auth as primary
- Team sharing / ACL inside Automerge docs (without Phase E design)
- Shadcn component museum “for completeness”
- Classic PRPL **Push** (HTTP/2 push / speculative early hints) as a primary perf strategy

---

## How to reopen / start a phase

1. Grill the change → update [GRILL_SUMMARY.md](./GRILL_SUMMARY.md)  
2. Spec / clarify → [docs/speckit/](../speckit/)  
3. Architecture + threat model if sync/auth/storage changes  
4. Track in [PROGRESS.md](./PROGRESS.md) as a new epic — not silent scope creep  
5. Implement phase acceptance checkboxes above; mark Done in PROGRESS
