import { RiArrowDownSLine, RiArrowUpDownLine, RiArrowUpSLine } from "@remixicon/react";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tusk2/ui";
import type { TaskListQuery, TaskProjection } from "@tusk2/shared";
import { TaskAttachmentMeta } from "./task-attachment-meta";
import { TaskFilters, type TaskFiltersProps } from "./task-filters";
import { TaskProgress } from "./task-progress";
import { TaskRowMenu } from "./task-row-menu";
import { TaskStatusBadge } from "./task-status-badge";
import { TaskTagsMeta } from "./task-tags-meta";

type TagOption = { id: string; name: string };
type SortBy = NonNullable<TaskListQuery["sortBy"]>;
type SortDir = NonNullable<TaskListQuery["sortDir"]>;

export type TaskDataTableProps = {
  rows: TaskProjection[];
  tags: TagOption[];
  loading: boolean;
  emptyKind: "empty" | "no-results" | null;
  highlightedIds?: string[];
  sortBy: SortBy;
  sortDir: SortDir;
  onSortChange: (sortBy: SortBy, sortDir: SortDir) => void;
  onCreate: () => void;
  /** Row/card open → detail sheet. */
  onOpenDetail: (task: TaskProjection) => void;
  /** Explicit edit (⋯ / mobile Edit) → edit mode in same sheet. */
  onEdit: (task: TaskProjection) => void;
  onRequestDelete: (task: TaskProjection) => void;
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  filters: TaskFiltersProps;
};

const SORT_COLUMNS: Array<{ id: SortBy; label: string }> = [
  { id: "title", label: "Title" },
  { id: "status", label: "Status" },
  { id: "progress", label: "Progress" },
  { id: "updatedAt", label: "Updated" },
];

function EmptyState({
  kind,
  onCreate,
}: {
  kind: "empty" | "no-results";
  onCreate: () => void;
}) {
  if (kind === "no-results") {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">No tasks match these filters.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="text-sm text-muted-foreground">No tasks yet. Create one to get started.</p>
      <Button type="button" onClick={onCreate}>
        New task
      </Button>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-3" aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-md" />
      ))}
    </div>
  );
}

function SortHeaderButton({
  column,
  label,
  sortBy,
  sortDir,
  onSortChange,
}: {
  column: SortBy;
  label: string;
  sortBy: SortBy;
  sortDir: SortDir;
  onSortChange: (sortBy: SortBy, sortDir: SortDir) => void;
}) {
  const active = sortBy === column;

  return (
    <button
      type="button"
      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-0.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => {
        if (!active) {
          onSortChange(column, column === "title" ? "asc" : "desc");
          return;
        }
        onSortChange(column, sortDir === "asc" ? "desc" : "asc");
      }}
    >
      {label}
      {active ? (
        sortDir === "asc" ? (
          <RiArrowUpSLine aria-hidden className="size-3.5" />
        ) : (
          <RiArrowDownSLine aria-hidden className="size-3.5" />
        )
      ) : (
        <RiArrowUpDownLine aria-hidden className="size-3.5 opacity-40" />
      )}
    </button>
  );
}

function rangeLabel(page: number, pageSize: number, total: number) {
  if (total === 0) return "0 of 0";
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return `${start}–${end} of ${total}`;
}

/** Single datatable surface: filter toolbar + list/table + pagination footer. */
export function TaskDataTable({
  rows,
  tags,
  loading,
  emptyKind,
  highlightedIds = [],
  sortBy,
  sortDir,
  onSortChange,
  onCreate,
  onOpenDetail,
  onEdit,
  onRequestDelete,
  page,
  pageCount,
  total,
  pageSize,
  onPrevPage,
  onNextPage,
  filters,
}: TaskDataTableProps) {
  const mobileSortValue = `${sortBy}:${sortDir}`;
  const showFooter = !loading && !emptyKind && rows.length > 0;

  return (
    <section
      aria-label="Tasks"
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="border-b border-border p-3">
        <TaskFilters {...filters} />
        <div className="mt-2 md:hidden">
          <Label htmlFor="mobile-sort" className="sr-only">
            Sort tasks
          </Label>
          <Select
            value={mobileSortValue}
            onValueChange={(v) => {
              const [nextBy, nextDir] = v.split(":") as [SortBy, SortDir];
              onSortChange(nextBy, nextDir);
            }}
          >
            <SelectTrigger id="mobile-sort" aria-label="Sort tasks" className="min-h-10 h-10">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              {SORT_COLUMNS.flatMap((col) => [
                <SelectItem key={`${col.id}:asc`} value={`${col.id}:asc`}>
                  {col.label} · ascending
                </SelectItem>,
                <SelectItem key={`${col.id}:desc`} value={`${col.id}:desc`}>
                  {col.label} · descending
                </SelectItem>,
              ])}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        {loading ? (
          <ListSkeleton />
        ) : emptyKind ? (
          <EmptyState kind={emptyKind} onCreate={onCreate} />
        ) : (
          <>
            <div className="flex flex-col gap-2 p-3 md:hidden" role="list" aria-label="Task cards">
              {rows.map((task) => (
                <article
                  key={task.id}
                  role="listitem"
                  tabIndex={0}
                  className={
                    highlightedIds.includes(task.id)
                      ? "cursor-pointer rounded-lg border border-border bg-muted p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      : "cursor-pointer rounded-lg border border-border bg-background p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  }
                  onClick={() => onOpenDetail(task)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(task);
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h2
                          className={
                            task.status === "done"
                              ? "min-w-0 truncate text-sm font-semibold leading-snug text-muted-foreground"
                              : "min-w-0 truncate text-sm font-semibold leading-snug"
                          }
                        >
                          {task.title}
                        </h2>
                        <TaskAttachmentMeta count={task.attachments?.length ?? 0} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Updated {new Date(task.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <TaskStatusBadge status={task.status} className="shrink-0" />
                  </div>
                  <div className="mt-2 flex flex-col gap-2">
                    <TaskProgress value={task.progress} size="md" />
                    <TaskTagsMeta tagIds={task.tagIds} tags={tags} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      className="min-h-11"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(task);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      className="min-h-11"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDelete(task);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader className="bg-muted/50 [&_tr]:border-border hover:bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    {SORT_COLUMNS.map((col) => {
                      const active = sortBy === col.id;
                      const ariaSort = active
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none";
                      return (
                        <TableHead
                          key={col.id}
                          aria-sort={ariaSort}
                          className="h-9 bg-muted/50 px-3 py-0"
                        >
                          <SortHeaderButton
                            column={col.id}
                            label={col.label}
                            sortBy={sortBy}
                            sortDir={sortDir}
                            onSortChange={onSortChange}
                          />
                        </TableHead>
                      );
                    })}
                    <TableHead className="h-9 w-10 bg-muted/50 px-2 py-0">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((task) => (
                    <TableRow
                      key={task.id}
                      className={
                        highlightedIds.includes(task.id)
                          ? "cursor-pointer bg-muted transition-colors"
                          : "cursor-pointer transition-colors"
                      }
                      onClick={() => onOpenDetail(task)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onOpenDetail(task);
                        }
                      }}
                    >
                      <TableCell className="px-3 py-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <div
                            className={
                              task.status === "done"
                                ? "min-w-0 truncate font-medium text-muted-foreground"
                                : "min-w-0 truncate font-medium"
                            }
                          >
                            {task.title}
                          </div>
                          <TaskAttachmentMeta count={task.attachments?.length ?? 0} />
                        </div>
                        <TaskTagsMeta className="mt-0.5" tagIds={task.tagIds} tags={tags} />
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <TaskStatusBadge status={task.status} />
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <TaskProgress value={task.progress} />
                      </TableCell>
                      <TableCell className="px-3 py-2 text-muted-foreground">
                        {new Date(task.updatedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="w-10 px-2 py-1.5 text-right">
                        <TaskRowMenu
                          task={task}
                          onEdit={onEdit}
                          onRequestDelete={onRequestDelete}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {showFooter ? (
        <div className="flex flex-col gap-2 border-t border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {rangeLabel(page, pageSize, total)}
            <span className="text-muted-foreground/80"> · page {page}/{pageCount}</span>
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              disabled={page <= 1}
              onClick={onPrevPage}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              disabled={page >= pageCount}
              onClick={onNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
