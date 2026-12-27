# Progress & Spec Compliance — Tusk2 MVP

**Updated:** 2026-12-27 (Phase A: BroadcastChannel, first-sync splash, soft toast)  
**Topology:** B · **Auth:** single-user account · **Version:** 0.1.3 ([CHANGELOG.md](../../CHANGELOG.md))  
**Runtime:** Docker Compose dev validated (`./scripts/smoke-compose.sh` PASS; includes blob PUT/GET + CORS `x-file-name`)  
**Production:** `https://tusk2.adillaboray.my.id` + `https://tusk2-api.adillaboray.my.id` (Alibaba ECS, Caddy, Netlify DNS) — live **0.1.2** (2026-12-25). First VPS: [PRODUCTION-DEPLOY-CHECKLIST.md](../ops/PRODUCTION-DEPLOY-CHECKLIST.md)

This document is the living bridge between PRD/spec and the codebase. Prefer updating this when shipping features.  
**Deferred / phase-2:** [NEXT_PLAN.md](./NEXT_PLAN.md)

---

## 1. Verdict

| Area | Status |
|------|--------|
| Planning / Spec Kit artifacts | Done |
| Monorepo scaffold | Done |
| Auth API + login/register + logout/devices UI | **Done** |
| Local-first task CRUD + datatable | Done (tag/category filters + responsive cards/table) |
| Image attachments UI | **Done** (upload + preview + IndexedDB pending queue + flush on sync; CORS + verify scripts) |
| UI skills (shadcn + ui-ux-pro-max) + designs/ui.md | Done |
| Shadcn preset `b7kBs9lVD9` (nova/zinc) applied to `apps/web` | Done |
| Shell AppHeader (SyncChip + Auth dropdown + Tooltip; compact py-2) | Done |
| Shell AppHeader full-bleed (`justify-between`, main stays max-w-6xl) | Done |
| Shell AppFooter client version (`APP_META` / `APP_VERSION`) | **Done** (2026-12-11; SyncChip dialog keeps rich runtime) |
| Shell UI stack (`@/components/ui` base-nova for chrome) | Done |
| Tasks UX pass (split components, delete confirm, debounce, empty CTA) | Done |
| Tasks Tabs (Tasks/Organize), list-first, column sort | Done |
| Header workspace nav (`/` + `/organize`) + New task CTA | Done |
| Tasks single datatable card (filters + compact table + footer) | Done |
| Tasks filter progressive disclosure (primary + More) | Done |
| Tasks row ⋯ menu (compact Edit/Delete) | Done |
| Tasks status badge + progress bar visuals | Done |
| Tasks attachment meta (icon+count, not Badge) | Done |
| Tasks single Sheet (detail ↔ edit ↔ create) | Done |
| TaskSheet width + description URL wrap | **Done** (0.1.2; full-width &lt; `md`, half viewport `md+`; `wrap-anywhere`) |
| Tasks Sheet inline create tag/category | Done |
| Tasks list tags capped (+N, no wrap) | Done |
| CRDT sync (HTTP merge) | **Done** (MVP transport; first-sync adopts client doc — no empty `from()` merge) |
| Sync + image automated verify | **Done** (`scripts/verify-task-images.mjs`, `scripts/verify-offline-client-sim.mjs`) |
| Sync acceptance checklist | **Done** (manual two-browser — [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md); automated image path covered) |
| PWA offline QA notes | **Done** for Scenario A ([PWA_QA.md](./PWA_QA.md); prod PASS 2026-12-16). Scenario B optional still open. Install / fonts / update prompt → NEXT_PLAN Phase D |
| Docker Compose (dev) + smoke | Done |
| Multi-tab live list (BroadcastChannel) | **Done** (2026-12-27; peer tabs rehydrate from IndexedDB) |
| First-sync splash | **Done** (2026-12-27; virgin signed-in online device only). Manual QA: [SPLASH_QA.md](./SPLASH_QA.md) |
| Soft toast after quiet pull / peer change | **Done** (2026-12-27; list updates first; optional row highlight) |
| Sync-on-focus / quiet pull | **Shipped** (visibility + pageshow pull, pagehide flush). Side-by-side while focused remains Phase C |
| Auth hardening (rate limits, CSP, password change) | **Deferred** → NEXT_PLAN Phase B |
| Client SQLite/OPFS | **Deferred** → NEXT_PLAN Phase C |
| WS / Automerge sync-protocol | **Deferred** → NEXT_PLAN Phase C |
| Organize list + rename + soft-delete UI | **Done** (2026-12-11; list-first card, usage counts, header hides New task) |
| Feature UI migrate `@tusk2/ui` → shell | **Deferred** → NEXT_PLAN Phase D (Organize still `@tusk2/ui` forms) |
| PWA install, offline fonts, SW update prompt, adapted PRPL | **Deferred** → NEXT_PLAN Phase D |
| Client WebP Web Worker optimize | **Deferred** → NEXT_PLAN Phase D (Grill direction locked 2026-12-11) |
| Topology C / multi-user | **Deferred** → NEXT_PLAN Phase E |
| Prod VPS HTTPS (`docker compose` + Caddy) | **Done** (2026-12-16; account registered on prod) |
| Prod smoke + verify scripts | **Done** (2026-12-16; `smoke-compose.sh`, `verify-*` @ prod API) |
| PWA Scenario A manual (prod) | **Done** (2026-12-16; signed-in + signed-out; auth offline toast → NEXT_PLAN Phase D) |
| Prod-like `docker compose` image smoke | **Done** (prod URLs) |

**Overall:** MVP product stories for foundation + sync/media + org are **implemented**. Production is **live** on a single VPS; remaining ops = backup/monitoring, optional prod smoke/PWA log, and phase-2 in NEXT_PLAN.

---

## 2. Spec story matrix

### P0 — Foundation ([specify-mvp.md](../speckit/specify-mvp.md))

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 1 | Register / sign in + refresh | **Done** | + logout / logout-all / device list UI |
| 2 | PWA / offline | **Partial→Ready** | Scenario A (local-first) required; B (SW shell) optional; install/manifest → Phase D |
| 3 | Offline task CRUD | **Done** | Automerge + IDB projections |
| 4 | Datatable page/filter/sort local | **Done** | + tag & category filters in UI |

### P0 — Sync & media

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 5 | Multi-device CRDT sync | **Done (MVP)** | HTTP pushPull; first sync adopts client doc; ACCEPTANCE_SYNC.md |
| 6 | Image attach/view | **Done** | Attach/preview; offline pending queue; flush on `syncNow`; CORS allows `x-file-name`; smoke + verify scripts |
| 7 | Sync status non-blocking | **Done** | Header badge + background sync |

### P1 — Organization & platform

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 8 | Tags + categories | **Done** | Organize library (list/rename/soft-delete) + Sheet inline create + assign + filter |
| 9 | Docker Compose health + logs | **Done** | `docker-compose.dev.yml`; pino JSON |
| 10 | OpenAPI | **Done** | `/openapi.json` from tRPC meta + Zod |

---

## 3. PRD requirements

| ID | Requirement | Status |
|----|-------------|--------|
| F1 | Task CRUD fields | **Done** (incl. attachments UI) |
| F2 | Tag/category CRUD | **Done** (Organize list + create + rename + soft-delete; Sheet inline create; filter) |
| F3 | Image blob API + UI | **Done** (CORS header fix 2026-12-11; bytes → `blobs` table + volume) |
| F4 | Automerge docs | **Done** (first-sync adopt-client fix 2026-12-11) |
| F5 | Projections for datatable | **Done** — client IndexedDB |
| F6 | tRPC surface | **Done** |
| F7 | OpenAPI from Zod | **Done** |
| F8 | PWA SW network-only for API | **Configured** + QA doc |
| F9 | Structured logs | **Done** |
| N1–N7 | NFRs | **Mostly met**; prod smoke / CSP still thin |

---

## 4. Architecture drift (intentional)

| Planned | Implemented | Decision |
|---------|-------------|----------|
| Client wa-sqlite / OPFS SQLite | IndexedDB projections | Deferred — [NEXT_PLAN.md](./NEXT_PLAN.md) |
| Nested `filters` object in list query | Flat scalars | OpenAPI GET compatibility |
| Automerge sync protocol / WS | HTTP base64 full-doc merge; **first sync = adopt client** (never merge virgin `from()` empty) | Deferred WS — NEXT_PLAN |
| Live multi-tab table updates | Boot + `online` + Sync now + sync-on-focus + BroadcastChannel peer rehydrate. No pull while the window stays focused | Focused live pull is Phase C |
| HttpOnly refresh cookie | Access+refresh in IndexedDB | Simpler SPA; XSS remains critical (CSP next) |
| Hono vs Bun.serve | **Hono** on Bun | Locked |

---

## 5. Security checklist (from security.md)

| Check | Status |
|-------|--------|
| Unauth protected routes → 401 | **Pass** (smoke) |
| Cross-user IDOR test | Not automated yet |
| Bad/oversized upload → 400 | API + client validation |
| Browser blob PUT CORS (`x-file-name`) | **Pass** (smoke asserts Allow-Headers) |
| Password change invalidates refresh | `logoutAll` UI exists; no password-change flow |
| SW cache has no `/trpc` JSON | Configured; verify via PWA_QA |
| Logs without task titles/tokens | pino redact paths set |

---

## 6. Ops

| Item | Status |
|------|--------|
| `docker-compose.dev.yml` hot reload | **Done** |
| `scripts/smoke-compose.sh` | **Done** (+ blob PUT/GET + CORS `x-file-name`) |
| `scripts/verify-task-images.mjs` | **Done** — create/update/delete + offline-sim blob flush |
| `scripts/verify-offline-client-sim.mjs` | **Done** — pending queue → reconnect flush → sync |
| `scripts/verify-sync-matrix.mjs` | **Done** — D1–D13 merge/delete/race + C2/C3/C6/C7 focus lifecycle |
| `scripts/verify-phase-a.mjs` | **Done** — BroadcastChannel peer message, list fingerprint, first-sync gate timeout |
| `docker-compose.yml` prod-like images | **Deployed** 2026-12-16 (`tusk2*.adillaboray.my.id`); prod `smoke-compose.sh` optional |
| API `GET /` docs index | **Done** |

---

## 7. Backlog

### Now / soon (ops & QA)

1. Optional: record [PWA_QA.md](./PWA_QA.md) **Scenario B** if SW is available on a prod-like build (Scenario A manual PASS on prod 2026-12-16)
2. Prod-like compose smoke + CSP headers on web
3. Optional: wire `verify-task-images.mjs` / offline sim into CI
4. Production two-device pass is logged in [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) (2026-12-17)

### Phase-2 (see [NEXT_PLAN.md](./NEXT_PLAN.md))

Execution order: **A → B → D (as capacity) → C → E**

| Phase | Focus |
|-------|--------|
| **A** FE | BroadcastChannel, first-sync splash, and soft toast shipped 2026-12-27. Sync-on-focus + pagehide flush shipped. TaskSheet Option A width shipped (full &lt; `md`, 50vw `md+`); long description URLs wrap |
| **B** BE (+ FE auth) | Rate limits, CSP/headers, password change, per-device revoke |
| **C** BE+FE | Incremental/WS sync, tombstone GC, optional OPFS SQLite |
| **D** FE | Migrate `@tusk2/ui` → shell UI; TanStack; PWA install; offline font precache; SW update prompt; adapted PRPL; client WebP worker (Organize CRUD shipped) |
| **E** Gate | Topology C (new Grill required) |

---

## 8. Doc index

| Doc | Role |
|-----|------|
| [GRILL_SUMMARY.md](./GRILL_SUMMARY.md) | Locked decisions |
| [PRD.md](./PRD.md) | Product requirements |
| [PROGRESS.md](./PROGRESS.md) | This compliance tracker |
| [NEXT_PLAN.md](./NEXT_PLAN.md) | Deferred / phase-2 |
| [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) | Two-device sync checklist |
| [PWA_QA.md](./PWA_QA.md) | Offline QA: Scenario A (local-first) + B (SW shell); install → Phase D |
| [SPLASH_QA.md](./SPLASH_QA.md) | Manual first-sync splash scenarios and pass table |
| `scripts/verify-task-images.mjs` | Automated task CRUD + blob DB insert verify |
| `scripts/verify-offline-client-sim.mjs` | Offline pending blob → online flush sim |
| `scripts/verify-phase-a.mjs` | BroadcastChannel, fingerprint, first-sync gate |
| graphify skill + rule | **Done** (`.agents/skills/graphify`, `.cursor/rules/graphify.mdc`; fresh `graphify-out/` 2026-12-11) |
| git / release / architecture skills | **Done** (`.agents/skills/{git-workflow-and-versioning,release-skills,improve-codebase-architecture}` + matching `.cursor/rules/*.mdc`; catalogued in SKILLS.md) |
| [architecture.md](../designs/architecture.md) | Technical design |
| [security.md](../designs/security.md) | Threat model |
| [ui.md](../designs/ui.md) | UI contract |
| [SITEMAP.md](../designs/SITEMAP.md) | Design doc map |
| [speckit/](../speckit/) | Constitution + specify |
| [SKILLS.md](./SKILLS.md) | Agent skills |
