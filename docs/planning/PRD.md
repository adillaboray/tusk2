# PRD — Tusk2 MVP

**Product:** Tusk2  
**Version:** MVP 0.1 (implementation) — aligns with `APP_VERSION` in `packages/shared`  
**Audience:** Solo knowledge workers who need offline-capable task tracking across devices  
**Topology:** B — single user, multi-device CRDT sync  
**Auth:** Single-user account (email + password)  
**Progress tracker:** [PROGRESS.md](./PROGRESS.md)  
**Phase-2 backlog:** [NEXT_PLAN.md](./NEXT_PLAN.md)

---

## 1. Problem

People lose task context when offline or switching devices. Cloud-only task apps fail on flaky networks; pure local apps do not sync. Tusk2 must feel instant offline and reconcile cleanly when back online — without team/ACL complexity in MVP.

## 2. Goals

1. Create and manage tasks fully offline after install/first load.
2. Sync the same user’s data across their devices with CRDT merge.
3. Organize with multiple tags, categories, descriptions, images, and progress.
4. Browse tasks via a standard datatable (pagination, filter, sort).
5. Ship a coherent Shadcn-based UI and operable Docker Compose stack with logs and OpenAPI.

## 3. Non-goals (MVP)

- Multi-user workspaces, sharing, roles, invites
- Realtime presence/cursors/chat
- Native iOS/Android apps
- Billing, orgs, SSO/SAML
- Postgres or multi-region HA
- Registering every Shadcn component regardless of use
- Live multi-tab list without Sync now (BroadcastChannel → [NEXT_PLAN.md](./NEXT_PLAN.md) Phase A). Sync-on-focus shipped; a window that stays focused is Phase C

## 4. Users & personas

| Persona | Need |
|---------|------|
| Solo operator | Capture tasks offline on laptop/phone; sync later |
| Self-hoster | Run API + SQLite + blobs via Docker Compose |

One account = one user. Devices are endpoints of that user, not separate tenants.

## 5. User stories

### Auth & devices

- As a user, I can register with email + password and sign in. *(shipped)*
- As a user, I can stay signed in across sessions via refresh token. *(shipped)*
- As a user, I can list devices and sign out current / all devices. *(shipped — `listDevices` + logout / logoutAll UI)*
- As a user, I can change password and revoke a single device. *(deferred — [NEXT_PLAN.md](./NEXT_PLAN.md) Phase B)*

### Tasks

- As a user, I can create/edit/delete a task with title, description, status (`todo` | `doing` | `done`), and optional progress 0–100. *(shipped)*
- As a user, I can assign multiple tags and one category. *(shipped — Organize library list/create/rename/soft-delete; task Sheet inline-create while editing)*
- As a user, I can attach up to 10 images (jpeg/png/webp, ≤5MB each) and see them when viewing a task. *(shipped — dialog attach/preview; IndexedDB pending queue; flush on sync)*
- As a user, changes work offline and sync when online without manual conflict UI for field merges (CRDT). *(shipped MVP HTTP `sync.pushPull`)*

### Datatable

- As a user, I can list tasks in a datatable with default page size 20, offset pagination. *(shipped — single card: filters + table/cards + footer)*
- As a user, I can filter by status, tag, category, and text search on title. *(shipped — primary: search + status; tag/category behind More)*
- As a user, I can sort by updatedAt, title, status, or progress. *(shipped — column headers `md+`; select `<md`)*
- As a user, empty/error/loading states are visible via UI (skeleton/toast). *(shipped)*
- As a user, I can scan status and progress at a glance. *(shipped — semantic status badge + progress bar/%)*

### PWA / offline

- As a user, the app works offline after first load (local-first). *(Scenario A — [PWA_QA.md](./PWA_QA.md); install/shortcut/standalone → NEXT_PLAN Phase D)*
- As a user, reloading offline still mounts the shell when SW is active. *(Scenario B optional — [PWA_QA.md](./PWA_QA.md))*
- As a user, local edits are durable in the browser store until sync succeeds. *(shipped)*
- As a user, I see sync status (synced / pending / error) without blocking local edits. *(shipped — SyncChip; boot + online + Sync now)*

### Platform

- As an operator, I can run Compose and get API, web, volumes, and JSON logs. *(dev compose shipped; prod-like smoke gate pending)*
- As an integrator, I can read OpenAPI generated from the same schemas as tRPC. *(shipped)*

## 6. Functional requirements

| ID | Requirement | Impl note |
|----|-------------|-----------|
| F1 | Task CRUD with fields: id, title, description, status, progress?, tagIds[], categoryId?, attachmentMeta[], timestamps | Done |
| F2 | Tag and category CRUD (user-scoped) | Done — Organize list + rename + soft-delete; Sheet inline create; assign/filter |
| F3 | Image upload/download via authenticated blob API; CRDT stores metadata only | Done — pending queue + flush; CORS `x-file-name`; smoke/verify. Client WebP worker optimize → NEXT_PLAN Phase D |
| F4 | Automerge documents for mergeable task/tag/category state | Done — first sync adopts client doc (2026-12-11) |
| F5 | Projections power datatable queries | Server SQLite; client IndexedDB MVP |
| F6 | tRPC procedures for auth, tasks/projections, tags, categories, sync, blobs | Done |
| F7 | OpenAPI document exported from shared Zod schemas | Done |
| F8 | PWA service worker caches app shell; does not blindly cache authed API/blob responses | Configured (Scenario B); install/manifest polish → NEXT_PLAN Phase D |
| F9 | Structured logging (requestId, route, status, duration, hashed userId) | Done |

## 7. Non-functional requirements

| ID | NFR |
|----|-----|
| N1 | Offline task create/edit/list from projections without network |
| N2 | Sync eventually consistent; no silent data loss on concurrent multi-device edits to different fields |
| N3 | Server SQLite WAL; single-writer discipline; backup before migrations |
| N4 | Attachment validation: MIME allowlist + size limits |
| N5 | Secrets only via env; never in images or client bundles |
| N6 | A11y baseline for table, dialogs, forms (keyboard + labels); status not color-alone |
| N7 | English UI copy for MVP |
| N8 | App must not remain blank if local store init fails |

## 8. Success metrics

- Offline smoke: create 10 tasks offline → reload → still present → online sync → second device sees them. *(local + automated offline-sim PASS; two-browser acceptance log pending — [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md))*
- Datatable: filter+sort+page return consistent totals from projections.
- Compose: healthy API + web within one compose up. *(dev smoke PASS incl. blob PUT/GET + CORS)*
- OpenAPI: `/openapi.json` matches tRPC for documented routes.
- Security smoke: unauthenticated sync/list rejected; oversized upload rejected; blob upload inserts DB row.

## 9. Threats (product-level)

See [docs/designs/security.md](../designs/security.md). Hardening (rate limits, CSP, password change) → [NEXT_PLAN.md](./NEXT_PLAN.md) Phase B.

## 10. UX principles

- Brand/product presence on primary surfaces; one job per view.
- Local-first feel: optimistic local writes; sync is background status, not a modal gate.
- Full-bleed shell header: **Tasks | Organize** + **New task** (`/` only) + SyncChip + Auth; routes `/`, `/organize`, `/auth`.
- Datatable is the primary task surface (one card: filter toolbar + body + footer); detail/edit/create in **one Sheet** (detail ↔ edit modes; no stacked drawers).
- Dual UI stack (intentional): shell chrome `@/components/ui` (base-nova); feature screens `@tusk2/ui` until story-by-story migrate ([NEXT_PLAN.md](./NEXT_PLAN.md) Phase D).
- Curated Shadcn allow-list (see `tusk2-ui-shadcn`); no component museum.
- Toasts for errors and sync failures; never block the editor on sync lag.

## 11. Dependencies & docs

- Progress: [PROGRESS.md](./PROGRESS.md)
- Next plan: [NEXT_PLAN.md](./NEXT_PLAN.md)
- Architecture: [docs/designs/architecture.md](../designs/architecture.md)
- Security: [docs/designs/security.md](../designs/security.md)
- UI: [docs/designs/ui.md](../designs/ui.md)
- Grill: [GRILL_SUMMARY.md](./GRILL_SUMMARY.md)
- Skills: [SKILLS.md](./SKILLS.md)
- Spec Kit: [docs/speckit/](../speckit/)

## 12. Rollout

1. ~~Planning artifacts~~  
2. ~~Monorepo scaffold + auth + local projections~~  
3. ~~CRDT sync (HTTP) + datatable + Compose dev~~  
4. ~~Image attach UI + auth device list / logout UX~~  
5. Manual QA logs ([ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md), [PWA_QA.md](./PWA_QA.md)) + prod-like Compose / CSP gate  
6. Phase-2: [NEXT_PLAN.md](./NEXT_PLAN.md) — FE multi-tab → BE security → polish → sync scale → Topology C (gated)
