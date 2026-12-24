# Specify — Tusk2 MVP Epic

**Focus: what & why** (stack belongs in plan/architecture).  
Derived from [PRD](../planning/PRD.md) and [Grill](../planning/GRILL_SUMMARY.md).  
**Implementation matrix:** [PROGRESS.md](../planning/PROGRESS.md)

---

## Capability

A solo user can manage personal tasks on multiple devices with full offline use and automatic sync when online — including tags, categories, descriptions, image attachments, progress, and a filterable/sortable paginated task table.

## Why

Cloud-only apps fail offline; local-only apps fail across devices. Users need both without team/ACL complexity in the first release.

## User stories (priority)

### P0 — Foundation

1. Register and sign in with email + password; refresh session across visits.
2. Install/use PWA shell offline.
3. Create, edit, delete tasks offline (title, description, status, optional progress).
4. See tasks in a datatable (page 20, filter, sort) from local data while offline.

### P0 — Sync & media

5. Sync task/tag/category state across the user’s devices when online (CRDT merge).
6. Attach images to tasks (limits enforced); view them when online or if cached locally after download.
7. Observe sync status without blocking editing.

### P1 — Organization & platform

8. Manage tags (many per task) and categories. *(MVP: create + assign + filter; Organize create-only — no tag/category edit/delete UI yet → [NEXT_PLAN.md](../planning/NEXT_PLAN.md) Phase D)*
9. Operator runs the stack via Docker Compose with health and JSON logs.
10. Integrators can read OpenAPI for documented HTTP surface aligned with app contracts.

## Acceptance highlights

- Two browser profiles, same account: edit different fields offline → both online → merged result, no manual conflict UI.
- Oversized/non-image upload rejected with user-visible error.
- Unauthenticated sync rejected.
- Datatable total count matches projection filters.

## Out of scope (this specify)

Multi-user workspaces, roles, invites, native mobile, Postgres, billing, unused design-system components, client OPFS/SQLite, WS Automerge sync-protocol, live multi-tab list without Sync now (BroadcastChannel). Sync-on-focus shipped after MVP; a window that stays focused is Phase C.

Track deferred work in [NEXT_PLAN.md](../planning/NEXT_PLAN.md).
