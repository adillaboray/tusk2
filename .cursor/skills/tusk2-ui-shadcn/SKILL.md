---
name: tusk2-ui-shadcn
description: Curated Shadcn/ui usage policy for Tusk2 SPA — which components to use for tasks, datatable, auth, and sync status. Coordinates with vendored shadcn and ui-ux-pro-max skills. Use when building or changing frontend UI, forms, tables, dialogs, responsive layout, or design-system choices.
---

# Tusk2 UI / Shadcn Policy

## Companion skills (required handoff)

| Skill | When |
|-------|------|
| [`.agents/skills/ui-ux-pro-max`](../../../.agents/skills/ui-ux-pro-max/SKILL.md) | Before layout/responsive/a11y/visual decisions — run `scripts/search.py` |
| [`.agents/skills/shadcn`](../../../.agents/skills/shadcn/SKILL.md) | When composing or adding Shadcn primitives via CLI / rules |
| [tusk2-datatable](../tusk2-datatable/SKILL.md) | List filters, pagination, table↔card presentation |
| [docs/designs/ui.md](../../../docs/designs/ui.md) | Product UI contract |

**Policy wins over ecosystem defaults:** do not install every Shadcn component the official skill can add. Stay on the allow-list unless a user story + PR note justifies an exception.

## Principle

Use Shadcn as the design system **for needed UX**. Do **not** install or render every Shadcn primitive “because we can.”

## Allowed MVP set

`button`, `input`, `textarea`, `label`, `checkbox`, `select`, `badge`, `card`, `table`, `dialog`, `sheet`, `dropdown-menu`, `tabs`, `separator`, `skeleton`, `tooltip`, `form`, `sonner`/`toast`, `avatar`

Add a component only when a user story needs it; document why in the PR.

**Stack split (intentional):**
- **Shell chrome** (`AppHeader`, SyncChip, AuthMenu, **TaskSheet**): `apps/web/src/components/ui` (base-nova / Base UI) — Tooltip, DropdownMenu, Avatar, Button, Badge, Dialog, **Sheet**, Separator
- **Feature screens** (tasks list/filters, auth forms): prefer `@tusk2/ui` until migrated — do not mix both libraries in one component tree (`TaskSheet` may use shell Sheet + `@tusk2/ui` form controls as a documented bridge)

## Screen patterns

| Surface | Pattern |
|---------|---------|
| Task list | Route `/`. No page H1. **Single** `TaskDataTable` card: toolbar filters (no New task, no nested filter card) + body + pagination footer. Filters: primary = search + status; tag/category behind **More** (auto-open when set). **md+:** muted thead, compact rows, sortable headers; row **⋯** menu for Edit/Delete; status/progress/attachment meta; tags = `TaskTagsMeta` (max 2 + `+N`, nowrap). **&lt;md:** cards + sort `Select` + labeled Edit/Delete. **Row/card click → detail Sheet** (not edit). Delete → confirm. Create via header `requestNewTask` / empty CTA |
| Task detail / edit / create | **One** `TaskSheet` (`sheet` right): modes `detail` ↔ `edit` ↔ `create` — **never** stacked/side-by-side drawers. Width: full-width below `md`; from `md` half viewport (`md:w-1/2 md:max-w-[50vw]`). Override on `task-sheet.tsx` with `data-[side=right]:…` so `cn()` beats shell `w-3/4` / `sm:max-w-sm`; leave global `sheet.tsx` unchanged. Long description URLs wrap (`wrap-anywhere` + `min-w-0` / `overflow-x-hidden`); do not use `break-all` on prose. Detail has Edit/Delete; Edit replaces same Sheet; Save from edit returns to detail; create owned by `TaskCreateHost`. Inline **New category…** / **+ New tag** in form (CRDT upsert, case-insensitive dedupe, auto-select). Delete confirm stays Dialog |
| Auth | Route `/auth`. Card + Form; logout / devices. Header **hides** Tasks/Organize nav and New task |
| Sync | Shell `SyncChip` only |
| Shell layout | Full-bleed `AppHeader`: brand + **Tasks\|Organize** links (`aria-current`) \| **New task** (`/` only) + Sync + Avatar; hide workspace chrome on `/auth`; `main` `max-w-6xl`; **`AppFooter`** muted mono client version (`APP_META`) — not datatable pagination |
| Organize | Route `/organize` — **list-first** one card (Tags \| Categories): create + inventory + usage counts; inline rename; soft-delete confirm Dialog; no New task in header; `@tusk2/ui` forms (`task-organize.tsx`) |

## Responsive / a11y (from ui-ux-pro-max)

- Touch targets ≥ 44×44px; ≥ 8px gap between controls
- No horizontal page scroll; never ship wide tables unbroken on mobile
- Visible labels; field-level errors; `cursor-pointer` on clickable controls
- Respect `prefers-reduced-motion`; keep focus rings
- Safe-area insets on sticky header / full-bleed dialogs

## UX rules

- One primary job per view
- Optimistic local saves; sync status secondary
- Accessible labels, keyboard focus for dialog/sheet/table
- Prefer preset tokens in `apps/web/src/styles.css` (oklch zinc / `b7kBs9lVD9`); do not reintroduce ad-hoc HSL channel themes
- Typography: Instrument Sans (sans/heading) + Geist Mono (mono); icons: Remixicon
- Avoid purple/glow AI clichés and card-wrapping every region
- Apply / re-apply preset: `pnpm dlx shadcn@latest apply --preset b7kBs9lVD9 -y -c apps/web`

## Anti-patterns

- Card-wrapping every layout region
- Hero dashboards on the task list
- Duplicate toast systems
- Unrelated components added “for completeness”
- Desktop-only table UX without a mobile alternative
- Stacked / side-by-side drawers for detail + edit (use one Sheet with mode switch)
