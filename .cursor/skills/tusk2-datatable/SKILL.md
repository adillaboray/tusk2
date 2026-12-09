---
name: tusk2-datatable
description: Defines Tusk2 standard datatable query contract (offset pagination, filters, sort) for local and server SQLite projections. Use when building task lists, tRPC list procedures, OpenAPI list ops, or TanStack Table UI.
---

# Tusk2 Datatable

## Contract (packages/shared)

Default `pageSize`: **20** (max 100). Offset pagination. Page is **1-based**.  
Filters are **flat scalars** (OpenAPI GET compatible).

```ts
type TaskListQuery = {
  page: number
  pageSize: number
  sortBy: 'updatedAt' | 'title' | 'status' | 'progress'
  sortDir: 'asc' | 'desc'
  status?: 'todo' | 'doing' | 'done'
  tagId?: string
  categoryId?: string
  q?: string // title contains, case-insensitive
}

type TaskListResponse = {
  items: TaskProjectionRow[]
  total: number
  page: number
  pageSize: number
}
```

Use `normalizeTaskListQuery()` on the API before projection SQL.

## Implementation rules

- Query **projection tables** with indexes; same Zod for local DB helper and tRPC `tasks.list`
- Empty filters omit clauses; never string-concat SQL
- UI: one **datatable surface** (`TaskDataTable`) — filter toolbar + body + pagination footer in a single bordered card; do **not** wrap filters in a second Card
- Body: Shadcn **table on `md+`** (muted `thead`, compact `py-2` cells), **card list below `md`** (same query); skeleton loading + toast on error
- Filters: title `q` + **status** on the primary toolbar row; **tag** / **category** behind progressive “More” (auto-expand when active); sort; ≥ 44px touch targets
- Footer: range label (`start–end of total`) + Prev/Next inside the same card
- Wire OpenAPI from the same Zod schemas
- Follow [docs/designs/ui.md](../../../docs/designs/ui.md) + `tusk2-ui-shadcn` / `ui-ux-pro-max` for presentation

## Anti-patterns

- Cursor pagination for MVP lists (deferred)
- Loading all Automerge docs into memory to filter in JS
- Different filter param names between FE and API
- Shipping only a wide desktop table with no mobile card/scroll alternative
- Separate filter Card above a second table Card (double-card chrome)
