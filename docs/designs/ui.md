# UI / UX design — Tusk2

Living product-UI guidance for the SPA. Complements [architecture.md](./architecture.md) and the curated component policy.

## Skill collaboration

| Skill | Role |
|-------|------|
| [`.agents/skills/shadcn`](../../.agents/skills/shadcn/SKILL.md) | Component composition, CLI, styling rules for Shadcn |
| [`.agents/skills/ui-ux-pro-max`](../../.agents/skills/ui-ux-pro-max/SKILL.md) | Responsive/a11y/touch/layout intelligence (`scripts/search.py`) |
| [`.cursor/skills/tusk2-ui-shadcn`](../../.cursor/skills/tusk2-ui-shadcn/SKILL.md) | Tusk2 **policy**: which components/screens are allowed |
| [`.cursor/skills/tusk2-datatable`](../../.cursor/skills/tusk2-datatable/SKILL.md) | List query contract ↔ table/card presentation |

**Order for UI work:** `tusk2-elephant` → `ui-ux-pro-max` (UX search) → `tusk2-ui-shadcn` (curation) → `shadcn` (implement/compose) → `tusk2-datatable` when lists/filters change.

Do **not** add every Shadcn primitive because the ecosystem skill can. MVP allow-list stays in `tusk2-ui-shadcn`.

## Product visual direction

- **Preset:** `b7kBs9lVD9` (nova / zinc) applied via `pnpm dlx shadcn@latest apply --preset b7kBs9lVD9 -c apps/web`
- **Config:** `apps/web/components.json` (`style: base-nova`, zinc, Remixicon, menu inverted-translucent)
- **Product:** local-first productivity tool (Topology B, multi-device)
- **Tone:** flat/minimal, typography-led; zinc oklch tokens (`--radius: 0.625rem`)
- **Type:** Instrument Sans (body/heading) + Geist Mono (code) via `@fontsource-variable/*`
- **Surfaces:** soft zinc atmospheric background OK; avoid purple glow, card-everywhere layouts, hero dashboards on Tasks. Tasks uses **one** interactive datatable card (filters+list+footer), not stacked Cards.
- **Components today:** **Shell / chrome** uses base-nova under `apps/web/src/components/ui` (`@/components/ui/*`). Feature screens (tasks, auth forms) still use curated `@tusk2/ui` (Radix) — migrate story-by-story, don’t mix both in one surface.

## App shell (`AppHeader` + `AppFooter`)

- Header file: `apps/web/src/components/app-header.tsx`
- Footer file: `apps/web/src/components/app-footer.tsx` (wired in `router.tsx` `RootLayout`)
- **Width:** full-bleed chrome (`w-full`, no `max-w-6xl`) — `justify-between`; padding `px-4 sm:px-6 lg:px-8`. **Main** stays `max-w-6xl mx-auto`.
- Density: compact `py-2`
- Brand: ≥44px hit, `aria-label="Tusk2 home"`, `text-xl`
- **Workspace nav** (only on `/` and `/organize`, hidden on `/auth`): links **Tasks** | **Organize** with `aria-current="page"`
- **Primary CTA:** **New task** in header (icon-only `<sm`, labeled `sm+`) → `requestNewTask()` / `TaskCreateHost` **Sheet** (create mode); not duplicated in filters
- Actions right: **New task** (route `/` only) · SyncChip · AuthMenu  
  - **Organize** keeps Tasks|Organize nav but **hides New task** so the screen job stays labels
  - **SyncChip** — ghost icon + status dot; Tooltip; live `role="status"`; Dialog details (includes version + API/topology)
  - **AuthMenu** — guest Avatar+Tooltip → `/auth`; signed-in Avatar → DropdownMenu
- **AppFooter** — ambient client version only: muted Geist Mono `Tusk2 v{APP_VERSION}` (`APP_META` from `version-status.ts`); `aria-label="Application version"`; **not** a live region (SyncChip owns status announce); safe-area bottom inset; not the Tasks datatable pagination footer. Rich runtime stays in SyncChip dialog.

### App routes (SPA)

| Path | Screen |
|------|--------|
| `/` | Tasks datatable (one card: filters + table/cards + footer) + New task CTA |
| `/organize` | Tag & category library (one card: list + create + rename/delete) |
| `/auth` | Sign in / account (no workspace nav / New task) |

## Responsive patterns (must)

| Breakpoint | Tasks list | Task editor | Shell |
|------------|------------|-------------|-------|
| `< md` (~768) | Same datatable card: filters + sort `Select` + **cards**; click → **detail Sheet**; Edit → same Sheet edit mode; Delete confirms | Right Sheet **full-width** (`w-full max-w-full`), scrollable, 44px+ targets; long description URLs wrap (`wrap-anywhere`) | Full-bleed header; icon-only sync/account |
| `md+` | Same card: filter toolbar + **sortable table** + row **⋯** (Edit/Delete) + footer; row click → **detail Sheet** | Right Sheet **half viewport** (`md:w-1/2 md:max-w-[50vw]`); list stays visible beside it; long description URLs wrap | Full-bleed header (`justify-between`); main still `max-w-6xl` |

- Touch targets ≥ 44×44px; gap ≥ 8px between controls
- No horizontal page scroll; tables either cardify or wrap in `overflow-x-auto`
- Visible labels (not placeholder-only); errors next to fields
- `prefers-reduced-motion`: shorten/disable decorative transitions
- Safe-area padding for notched devices (`env(safe-area-inset-*)`)

## Screen jobs

1. **Tasks** (`/`) — no page H1. **One** datatable card (`TaskDataTable`) + **one** `TaskSheet` (never dual drawers): row/card → **detail**; Edit (detail footer / ⋯ / mobile) → **same Sheet edit mode**; Save → back to detail; Cancel edit → detail; create via header/`TaskCreateHost` create mode. **Inline create** tag/category in create/edit (dedupe by name; auto-select; no second overlay). Filters: primary = search + status + More/Clear; secondary tag/category behind More. Status/progress/attachment meta as before; list tags = capped chips + `+N` (`task-tags-meta`, nowrap; full tags in detail). Delete confirms (Dialog). Files: `task-sheet.tsx`, `task-data-table.tsx`, `task-filters.tsx`, `task-tags-meta.tsx`, `task-create-host.tsx`, delete dialog.
2. **Organize** (`/organize`) — **list-first** tag/category library: one `rounded-xl` card (two columns `md+`), each side = create row + inventory list with usage counts, inline rename, delete confirm (soft-delete CRDT). No page H1 (quiet helper line only). Header: workspace nav, **no** New task. Live refresh via `subscribeStore`. File: `task-organize.tsx`.
3. **Auth** (`/auth`) — sign-in/register; logout / logout-all / devices. Header omits workspace nav + New task.
4. **Sync** — shell `SyncChip` only (secondary).
5. **Version** — shell `AppFooter` shows client `APP_VERSION`; SyncChip dialog keeps full runtime meta.

### Sync / multi-tab UX (MVP vs next)

- Shipped: SyncChip + **boot** sync + `online` → `syncNow` + manual **Sync now** + sync-on-focus / pagehide flush. BroadcastChannel updates other same-origin tabs. First-sync splash covers a virgin signed-in device until adopt finishes. Quiet pull / peer change may toast “Task updated” after the list already shows the new row. A window that stays focused does not pull (Phase C).
- TaskSheet Option A width + description URL wrap shipped in 0.1.2.
- Design-system migrate (**Phase D**): feature screens `@tusk2/ui` → `@/components/ui` story-by-story.

Deferred expansions (extra Shadcn, Topology C, multi-tab live list): [NEXT_PLAN.md](../planning/NEXT_PLAN.md).

## Pre-ship checklist (UI)

- [ ] 375 / 768 / 1024 viewports usable without horizontal scroll
- [ ] Keyboard focus visible; dialog has title + close
- [ ] Loading/disabled feedback on save/sync/auth
- [ ] Contrast ≥ 4.5:1 for body text
- [ ] New Shadcn components justified against allow-list
