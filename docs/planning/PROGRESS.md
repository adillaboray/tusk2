# Progress & Spec Compliance — Tusk2 MVP

**Updated:** 2026-12-09  
**Topology:** B · **Auth:** single-user account  
**Runtime:** Docker Compose dev validated (`./scripts/smoke-compose.sh` PASS)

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
| Image attachments UI | **Done** (upload + preview + IndexedDB pending queue + flush on sync) |
| UI skills (shadcn + ui-ux-pro-max) + designs/ui.md | Done |
| Shadcn preset `b7kBs9lVD9` (nova/zinc) applied to `apps/web` | Done |
| Shell AppHeader (SyncChip + Auth dropdown + Tooltip; compact py-2) | Done |
| Shell AppHeader full-bleed (`justify-between`, main stays max-w-6xl) | Done |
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
| Tasks Sheet inline create tag/category | Done |
| Tasks list tags capped (+N, no wrap) | Done |
| CRDT sync (HTTP merge) | Done (MVP transport) |
| Sync acceptance checklist | **Done** (manual — [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md)) |
| PWA offline QA notes | **Done** ([PWA_QA.md](./PWA_QA.md); manual browser pass pending) |
| Docker Compose (dev) + smoke | Done |
| Multi-tab live list (BroadcastChannel) | **Deferred** → NEXT_PLAN Phase A |
| Sync-on-focus / quiet pull | **Deferred** → NEXT_PLAN Phase A |
| Auth hardening (rate limits, CSP, password change) | **Deferred** → NEXT_PLAN Phase B |
| Client SQLite/OPFS | **Deferred** → NEXT_PLAN Phase C |
| WS / Automerge sync-protocol | **Deferred** → NEXT_PLAN Phase C |
| Feature UI migrate + Organize CRUD | **Deferred** → NEXT_PLAN Phase D |
| Topology C / multi-user | **Deferred** → NEXT_PLAN Phase E |
| Prod-like `docker compose` image smoke | Not fully gated |

**Overall:** MVP product stories for foundation + sync/media + org are **implemented**. Remaining work is mostly ops hardening, manual QA logging, and phase-2 items in NEXT_PLAN.

---

## 2. Spec story matrix

### P0 — Foundation ([specify-mvp.md](../speckit/specify-mvp.md))

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 1 | Register / sign in + refresh | **Done** | + logout / logout-all / device list UI |
| 2 | PWA shell offline | **Partial→Ready** | Config + [PWA_QA.md](./PWA_QA.md); record browser pass in log |
| 3 | Offline task CRUD | **Done** | Automerge + IDB projections |
| 4 | Datatable page/filter/sort local | **Done** | + tag & category filters in UI |

### P0 — Sync & media

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 5 | Multi-device CRDT sync | **Done (MVP)** | HTTP pushPull; acceptance checklist in ACCEPTANCE_SYNC.md |
| 6 | Image attach/view | **Done** | Task dialog attach/preview; offline pending queue; flush on `syncNow` |
| 7 | Sync status non-blocking | **Done** | Header badge + background sync |

### P1 — Organization & platform

| # | Story | Status | Notes |
|---|-------|--------|-------|
| 8 | Tags + categories | **Done** | Create + assign + filter |
| 9 | Docker Compose health + logs | **Done** | `docker-compose.dev.yml`; pino JSON |
| 10 | OpenAPI | **Done** | `/openapi.json` from tRPC meta + Zod |

---

## 3. PRD requirements

| ID | Requirement | Status |
|----|-------------|--------|
| F1 | Task CRUD fields | **Done** (incl. attachments UI) |
| F2 | Tag/category CRUD | **Done** (create; filter; no delete UI) |
| F3 | Image blob API + UI | **Done** |
| F4 | Automerge docs | **Done** |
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
| Automerge sync protocol / WS | HTTP base64 full-doc merge | Deferred — NEXT_PLAN |
| Live multi-tab table updates | Boot + `online` + Sync now (no cross-tab) | Deferred — NEXT_PLAN Phase A |
| HttpOnly refresh cookie | Access+refresh in IndexedDB | Simpler SPA; XSS remains critical (CSP next) |
| Hono vs Bun.serve | **Hono** on Bun | Locked |

---

## 5. Security checklist (from security.md)

| Check | Status |
|-------|--------|
| Unauth protected routes → 401 | **Pass** (smoke) |
| Cross-user IDOR test | Not automated yet |
| Bad/oversized upload → 400 | API + client validation |
| Password change invalidates refresh | `logoutAll` UI exists; no password-change flow |
| SW cache has no `/trpc` JSON | Configured; verify via PWA_QA |
| Logs without task titles/tokens | pino redact paths set |

---

## 6. Ops

| Item | Status |
|------|--------|
| `docker-compose.dev.yml` hot reload | **Done** |
| `scripts/smoke-compose.sh` | **Done** |
| `docker-compose.yml` prod-like images | Present; not last smoke gate |
| API `GET /` docs index | **Done** |

---

## 7. Backlog

### Now / soon (ops & QA)

1. Run and log [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) two-browser pass
2. Run and log [PWA_QA.md](./PWA_QA.md) browser pass
3. Prod-like compose smoke + CSP headers on web

### Phase-2 (see [NEXT_PLAN.md](./NEXT_PLAN.md))

Execution order: **A → B → D (as capacity) → C → E**

| Phase | Focus |
|-------|--------|
| **A** FE | BroadcastChannel multi-tab + sync-on-focus |
| **B** BE (+ FE auth) | Rate limits, CSP/headers, password change, per-device revoke |
| **C** BE+FE | Incremental/WS sync, tombstone GC, optional OPFS SQLite |
| **D** FE | Migrate `@tusk2/ui` → shell UI; Organize CRUD; TanStack adopt-or-drop |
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
| [PWA_QA.md](./PWA_QA.md) | Offline / SW QA |
| [architecture.md](../designs/architecture.md) | Technical design |
| [security.md](../designs/security.md) | Threat model |
| [ui.md](../designs/ui.md) | UI contract |
| [SITEMAP.md](../designs/SITEMAP.md) | Design doc map |
| [speckit/](../speckit/) | Constitution + specify |
| [SKILLS.md](./SKILLS.md) | Agent skills |
