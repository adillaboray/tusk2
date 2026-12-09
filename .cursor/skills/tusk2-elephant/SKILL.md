---
name: tusk2-elephant
description: Loads Tusk2 project context, locked MVP decisions, and doc map. Use at the start of any Tusk2 session, when implementing features, updating specs, or when the user mentions Tusk2, local-first tasks, or this monorepo.
---

# Tusk2 Elephant (context loader)

## Locked decisions

- Topology **B**: solo user, multi-device CRDT sync
- Auth: **single-user** email + password; access **JWT** + opaque **refresh** (hashed server-side); devices bound to account; tokens in IndexedDB for SPA MVP
- No topology C (workspaces/roles/invites) in MVP
- App version **0.1.0** (`packages/shared` `APP_VERSION`)
- MVP product stories (foundation + sync/media + tasks/org UI) are **shipped**; remaining = ops/QA + [NEXT_PLAN.md](../../../docs/planning/NEXT_PLAN.md)

## Read first

1. [docs/planning/PROGRESS.md](../../../docs/planning/PROGRESS.md) — what is Done / open
2. [docs/planning/NEXT_PLAN.md](../../../docs/planning/NEXT_PLAN.md) — **phased BE/FE backlog** `A → B → D → C → E` (do not pull into MVP casually)
   - **A FE:** BroadcastChannel multi-tab + sync-on-focus  
   - **B BE (+ FE auth):** rate limits, CSP/headers, password change, per-device revoke  
   - **C BE+FE:** incremental/WS sync, tombstone GC, optional OPFS SQLite  
   - **D FE:** migrate `@tusk2/ui` → shell UI; Organize CRUD; TanStack adopt-or-drop  
   - **E Gate:** Topology C (new Grill required)
3. [docs/planning/GRILL_SUMMARY.md](../../../docs/planning/GRILL_SUMMARY.md)
4. [docs/planning/PRD.md](../../../docs/planning/PRD.md)
5. [docs/designs/architecture.md](../../../docs/designs/architecture.md)
6. [docs/designs/security.md](../../../docs/designs/security.md)
7. [docs/designs/ui.md](../../../docs/designs/ui.md) — when touching SPA UI / responsive UX
8. [docs/planning/SKILLS.md](../../../docs/planning/SKILLS.md) — skill catalog + UI handoff order

## Layout

- `apps/web` — Vite, TanStack Router, PWA, Automerge, IndexedDB projections, Shadcn (shell `@/components/ui` + feature `@tusk2/ui`)
- `apps/api` — Bun, Hono, tRPC, OpenAPI, SQLite WAL, sync, auth, blobs, pino
- `packages/shared` — Zod, types, datatable contract
- `packages/ui` — curated Shadcn wrappers (feature screens)
- `.agents/skills/shadcn` + `.agents/skills/ui-ux-pro-max` — vendored ecosystem UI skills
- `docker-compose.dev.yml` — preferred local/dev Compose

## Non-negotiables

- Client projections ≠ server Compose SQLite
- Automerge for mergeable fields; projections for list/filter/sort
- Blobs out-of-band (hash meta in CRDT only)
- One Zod source → tRPC + OpenAPI
- Keep PROGRESS.md updated when shipping features
- UI changes follow [ui.md](../../../docs/designs/ui.md) + curated allow-list (no component sprawl)
- Phase-2 work tracks to NEXT_PLAN phases — not silent MVP scope creep

## Companion skills

`tusk2-local-first`, `tusk2-security`, `tusk2-datatable`, `tusk2-docker-ops`, `tusk2-ui-shadcn`,  
ecosystem: `shadcn`, `ui-ux-pro-max` (see SKILLS.md collaboration order)
