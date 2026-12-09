# Next plan — post-MVP / phase-2

**Status:** Living phased backlog for work intentionally **not** in the shipped MVP product pass.  
**Updated:** 2026-12-09  
**App version lock:** 0.1.0  
**Related:** [PROGRESS.md](./PROGRESS.md) · [PRD.md](./PRD.md) · [architecture.md](../designs/architecture.md) · [security.md](../designs/security.md) · [ui.md](../designs/ui.md) · [GRILL_SUMMARY.md](./GRILL_SUMMARY.md) · [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) · [PWA_QA.md](./PWA_QA.md)

Use this doc when prioritizing after MVP product stories are Done. Do **not** pull phases into MVP casually — Grill + Spec Kit first for Topology C or storage/sync protocol changes.

---

## Execution order

```text
A (FE freshness) → B (BE security + FE auth) → D (FE polish, as capacity) → C (sync/storage scale) → E (Topology C gate)
```

**Ops/QA (stay on PROGRESS “now”, not phase epics):**

1. Record [ACCEPTANCE_SYNC.md](./ACCEPTANCE_SYNC.md) two-browser pass  
2. Record [PWA_QA.md](./PWA_QA.md) browser pass  
3. Prod-like `docker compose` smoke (overlaps Phase B CSP headers)

---

## Phase A — FE local freshness (highest user pain)

**Side:** Frontend (`apps/web`)  
**Why:** Each tab has its own in-memory Automerge; same-origin peers stay stale until Sync now / reload.

| Work | Detail | Primary files |
|------|--------|----------------|
| BroadcastChannel | After local write / successful sync: `BroadcastChannel("tusk2")` `{ type: "store-changed" }`. Peers rehydrate Automerge from IndexedDB **or** refresh projections + `emit()`. | `apps/web/src/lib/crdt-store.ts`, list subscribers |
| Soft toast | Optional non-blocking “Updated from another tab” (respect `prefers-reduced-motion`) | toast consumers |
| Sync-on-focus | `visibilitychange` → visible + online + signed-in → quiet `syncNow()` | `crdt-store.ts` / app shell |
| Docs | Tick acceptance when done | ACCEPTANCE_SYNC, PWA_QA, PROGRESS |

### Acceptance

- [ ] Tab A creates task → Tab B list updates without Sync now (same profile, same origin)
- [ ] Tab A deletes/edits → Tab B reflects after broadcast
- [ ] Focus returning to a signed-in tab converges with server without requiring a click (sync-on-focus)
- [ ] Documented in ACCEPTANCE_SYNC + PWA_QA

### Not sufficient alone

Toast “new tasks — click Sync” without auto-refresh.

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
| Incremental sync | BE+FE | Automerge sync messages over HTTP polling or WebSocket; keep CRDT + projection model |
| Doc compaction / tombstone GC | BE (+ FE soft-delete UX) | Soft-deleted tasks/tags/categories don’t bloat forever |
| Client SQLite / OPFS | FE | Feature-flag swap behind same `TaskListQuery`; only when WASM loader proven (sql.js previously broke Vite boot) |

### Acceptance

- [ ] Sync bandwidth / doc size materially better than full-doc merge under multi-device load
- [ ] Tombstoned entities GC’d under a documented policy
- [ ] If OPFS ships: same list contract; no CRDT scan for lists

---

## Phase D — FE product polish / design system

**Side:** Frontend  
**Why:** Dual UI stacks are intentional MVP debt; Organize is create-only.

| Work | Detail |
|------|--------|
| Migrate feature screens | `@tusk2/ui` → `@/components/ui` (base-nova) story-by-story — tasks, auth forms; do not mix stacks in one tree |
| Organize CRUD | List / rename / soft-delete tags & categories (CRDT already has `deleted?`) |
| TanStack Table | Adopt `useReactTable` for Tasks **or** remove unused `@tanstack/react-table` dependency |
| Allow-list growth | Extra Shadcn only with user story + PR justification (`tusk2-ui-shadcn`) |

### Acceptance

- [ ] Feature screens on one design stack (or clear remaining migrate backlog)
- [ ] Organize supports edit/delete with projection updates
- [ ] No orphaned TanStack Table dependency without usage
- [ ] New components documented against allow-list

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

---

## How to reopen / start a phase

1. Grill the change → update [GRILL_SUMMARY.md](./GRILL_SUMMARY.md)  
2. Spec / clarify → [docs/speckit/](../speckit/)  
3. Architecture + threat model if sync/auth/storage changes  
4. Track in [PROGRESS.md](./PROGRESS.md) as a new epic — not silent scope creep  
5. Implement phase acceptance checkboxes above; mark Done in PROGRESS
