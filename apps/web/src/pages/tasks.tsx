import { Link } from "@tanstack/react-router";
import { toast } from "@tusk2/ui";
import {
  DEFAULT_PAGE_SIZE,
  type TaskListQuery,
  type TaskProjection,
  type TaskStatus,
} from "@tusk2/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DeleteTaskDialog } from "../components/tasks/delete-task-dialog";
import { TaskDataTable } from "../components/tasks/task-data-table";
import { TaskSheet, type TaskSheetMode } from "../components/tasks/task-sheet";
import { loadSession } from "../lib/auth-store";
import { listLocalCategories, listLocalTags, listLocalTasks } from "../lib/local-db";
import { removeTask, subscribeStore } from "../lib/crdt-store";
import { subscribeFreshness } from "../lib/freshness-notify";
import { requestNewTask, subscribeNewTaskRequest } from "../lib/task-create";

const SEARCH_DEBOUNCE_MS = 250;

type SortBy = NonNullable<TaskListQuery["sortBy"]>;
type SortDir = NonNullable<TaskListQuery["sortDir"]>;

export function TasksPage() {
  const [authed, setAuthed] = useState(false);
  const [rows, setRows] = useState<TaskProjection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [filterTagId, setFilterTagId] = useState<string>("all");
  const [filterCategoryId, setFilterCategoryId] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortBy>("updatedAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [tags, setTags] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<TaskSheetMode>("detail");
  const [activeTask, setActiveTask] = useState<TaskProjection | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TaskProjection | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    const query: TaskListQuery = {
      page,
      pageSize: DEFAULT_PAGE_SIZE,
      sortBy,
      sortDir,
      q: q || undefined,
      status: status === "all" ? undefined : (status as TaskStatus),
      tagId: filterTagId === "all" ? undefined : filterTagId,
      categoryId: filterCategoryId === "all" ? undefined : filterCategoryId,
    };
    const result = await listLocalTasks(query);
    setRows(result.items);
    setTotal(result.total);
    setTags(await listLocalTags());
    setCategories(await listLocalCategories());
    setLoading(false);
  }, [page, q, sortBy, sortDir, status, filterTagId, filterCategoryId]);

  useEffect(() => {
    void loadSession().then((s) => setAuthed(!!s.user));
    void refresh();
    return subscribeStore(() => {
      void refresh();
    });
  }, [refresh]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setQ(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    return subscribeNewTaskRequest(() => {
      setSheetOpen(false);
      setActiveTask(null);
    });
  }, []);

  useEffect(() => {
    return subscribeFreshness((ids) => {
      setHighlightedIds(ids);
    });
  }, []);

  useEffect(() => {
    if (highlightedIds.length === 0) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setHighlightedIds([]);
      return;
    }
    const handle = window.setTimeout(() => setHighlightedIds([]), 1600);
    return () => window.clearTimeout(handle);
  }, [highlightedIds]);

  useEffect(() => {
    if (!activeTask) return;
    const next = rows.find((r) => r.id === activeTask.id);
    if (next) setActiveTask(next);
  }, [rows, activeTask?.id]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(q) ||
      status !== "all" ||
      filterTagId !== "all" ||
      filterCategoryId !== "all",
    [q, status, filterTagId, filterCategoryId],
  );

  const emptyKind = useMemo(() => {
    if (loading || rows.length > 0) return null;
    return hasActiveFilters ? "no-results" : "empty";
  }, [loading, rows.length, hasActiveFilters]);

  const pageCount = Math.max(1, Math.ceil(total / DEFAULT_PAGE_SIZE));

  function openDetail(task: TaskProjection) {
    setActiveTask(task);
    setSheetMode("detail");
    setSheetOpen(true);
  }

  function openEdit(task: TaskProjection) {
    setActiveTask(task);
    setSheetMode("edit");
    setSheetOpen(true);
  }

  function clearFilters() {
    setSearchInput("");
    setQ("");
    setStatus("all");
    setFilterTagId("all");
    setFilterCategoryId("all");
    setPage(1);
  }

  function onSortChange(nextBy: SortBy, nextDir: SortDir) {
    setPage(1);
    setSortBy(nextBy);
    setSortDir(nextDir);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const deletedId = pendingDelete.id;
    setDeleting(true);
    try {
      await removeTask(deletedId);
      toast.success("Task deleted");
      setPendingDelete(null);
      if (activeTask?.id === deletedId) {
        setSheetOpen(false);
        setActiveTask(null);
      }
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {!authed ? (
        <p className="text-sm text-muted-foreground">
          Working offline.{" "}
          <Link to="/auth" className="font-medium text-primary">
            Sign in
          </Link>{" "}
          to sync across devices.
        </p>
      ) : null}

      <TaskDataTable
        rows={rows}
        tags={tags}
        loading={loading}
        emptyKind={emptyKind}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={onSortChange}
        highlightedIds={highlightedIds}
        onCreate={() => requestNewTask()}
        onOpenDetail={openDetail}
        onEdit={openEdit}
        onRequestDelete={setPendingDelete}
        page={page}
        pageCount={pageCount}
        total={total}
        pageSize={DEFAULT_PAGE_SIZE}
        onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
        filters={{
          searchInput,
          onSearchInputChange: setSearchInput,
          status,
          onStatusChange: (v) => {
            setPage(1);
            setStatus(v);
          },
          filterTagId,
          onFilterTagChange: (v) => {
            setPage(1);
            setFilterTagId(v);
          },
          filterCategoryId,
          onFilterCategoryChange: (v) => {
            setPage(1);
            setFilterCategoryId(v);
          },
          tags,
          categories,
          hasActiveFilters,
          onClearFilters: clearFilters,
        }}
      />

      <TaskSheet
        open={sheetOpen}
        mode={sheetMode}
        task={activeTask}
        tags={tags}
        categories={categories}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setActiveTask(null);
        }}
        onModeChange={setSheetMode}
        onSaved={refresh}
        onMetaChanged={refresh}
        onRequestDelete={setPendingDelete}
      />

      <DeleteTaskDialog
        task={pendingDelete}
        busy={deleting}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
