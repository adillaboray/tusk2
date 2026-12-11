import { RiAddLine, RiDeleteBinLine, RiEditLine } from "@remixicon/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  toast,
} from "@tusk2/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  removeCategory,
  removeTag,
  renameCategory,
  renameTag,
  subscribeStore,
  upsertCategory,
  upsertTag,
} from "../../lib/crdt-store";
import { listLocalCategories, listLocalTags, listLocalTasks } from "../../lib/local-db";

type MetaItem = { id: string; name: string };
type Kind = "tag" | "category";
type PendingDelete = { kind: Kind; id: string; name: string; usedBy: number };

function findByName(items: MetaItem[], name: string) {
  const needle = name.trim().toLowerCase();
  return items.find((item) => item.name.trim().toLowerCase() === needle);
}

function MetaSection({
  kind,
  title,
  items,
  usage,
  loading,
  onCreate,
  onRename,
  onRequestDelete,
}: {
  kind: Kind;
  title: string;
  items: MetaItem[];
  usage: Record<string, number>;
  loading: boolean;
  onCreate: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onRequestDelete: (item: MetaItem) => void;
}) {
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const label = kind === "tag" ? "tag" : "category";
  const headingId = `organize-${kind}s`;
  const inputId = `organize-new-${kind}`;

  async function submitCreate() {
    const name = draft.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      await onCreate(name);
      setDraft("");
    } finally {
      setCreating(false);
    }
  }

  async function submitRename() {
    if (!editingId || savingEdit) return;
    const name = editName.trim();
    if (!name) return;
    setSavingEdit(true);
    try {
      await onRename(editingId, name);
      setEditingId(null);
      setEditName("");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col">
      <div className="border-b border-border px-3 py-2.5">
        <h2 id={headingId} className="text-sm font-medium">
          {title}
          <span className="ml-2 font-normal text-muted-foreground" aria-hidden>
            {loading ? "…" : items.length}
          </span>
          <span className="sr-only">
            {loading ? "Loading" : `${items.length} ${title.toLowerCase()}`}
          </span>
        </h2>
      </div>

      <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor={inputId}>New {label}</Label>
          <Input
            id={inputId}
            placeholder={kind === "tag" ? "e.g. work" : "e.g. personal"}
            value={draft}
            disabled={creating}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submitCreate();
              }
            }}
          />
        </div>
        <Button
          type="button"
          className="min-h-11 shrink-0 sm:min-w-28"
          disabled={creating || !draft.trim()}
          onClick={() => void submitCreate()}
        >
          <RiAddLine className="size-4" aria-hidden />
          {creating ? "Adding…" : `Add ${label}`}
        </Button>
      </div>

      <div className="min-h-32 flex-1 p-2">
        {loading ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-3 py-8 text-center">
            <p className="text-sm text-foreground">No {title.toLowerCase()} yet</p>
            <p className="text-sm text-muted-foreground">
              Add one above to use when filtering and editing tasks.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1" aria-label={title}>
            {items.map((item) => {
              const usedBy = usage[item.id] ?? 0;
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50"
                >
                  {isEditing ? (
                    <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                      <Label htmlFor={`edit-${kind}-${item.id}`} className="sr-only">
                        Rename {label}
                      </Label>
                      <Input
                        id={`edit-${kind}-${item.id}`}
                        className="min-w-0 flex-1"
                        value={editName}
                        disabled={savingEdit}
                        autoFocus
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void submitRename();
                          }
                          if (e.key === "Escape") {
                            setEditingId(null);
                            setEditName("");
                          }
                        }}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-10"
                          disabled={savingEdit}
                          onClick={() => {
                            setEditingId(null);
                            setEditName("");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-10"
                          disabled={savingEdit || !editName.trim()}
                          onClick={() => void submitRename()}
                        >
                          {savingEdit ? "Saving…" : "Save"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {usedBy === 0
                            ? "Not used on tasks"
                            : usedBy === 1
                              ? "Used on 1 task"
                              : `Used on ${usedBy} tasks`}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={`Rename ${item.name}`}
                          onClick={() => {
                            setEditingId(item.id);
                            setEditName(item.name);
                          }}
                        >
                          <RiEditLine className="size-4" aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => onRequestDelete(item)}
                        >
                          <RiDeleteBinLine className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export function TaskOrganize() {
  const [tags, setTags] = useState<MetaItem[]>([]);
  const [categories, setCategories] = useState<MetaItem[]>([]);
  const [tagUsage, setTagUsage] = useState<Record<string, number>>({});
  const [categoryUsage, setCategoryUsage] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    const [nextTags, nextCategories, taskPage] = await Promise.all([
      listLocalTags(),
      listLocalCategories(),
      listLocalTasks({ page: 1, pageSize: 100, sortBy: "updatedAt", sortDir: "desc" }),
    ]);
    let tasks = taskPage.items;
    if (taskPage.total > taskPage.items.length) {
      const all = await listLocalTasks({
        page: 1,
        pageSize: Math.min(Math.max(taskPage.total, 1), 500),
        sortBy: "updatedAt",
        sortDir: "desc",
      });
      tasks = all.items;
    }
    const nextTagUsage: Record<string, number> = {};
    const nextCategoryUsage: Record<string, number> = {};
    for (const task of tasks) {
      for (const tagId of task.tagIds) {
        nextTagUsage[tagId] = (nextTagUsage[tagId] ?? 0) + 1;
      }
      if (task.categoryId) {
        nextCategoryUsage[task.categoryId] = (nextCategoryUsage[task.categoryId] ?? 0) + 1;
      }
    }
    setTags(nextTags.map((t) => ({ id: t.id, name: t.name })));
    setCategories(nextCategories.map((c) => ({ id: c.id, name: c.name })));
    setTagUsage(nextTagUsage);
    setCategoryUsage(nextCategoryUsage);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    return subscribeStore(() => {
      void refresh();
    });
  }, [refresh]);

  const statusLabel = useMemo(() => {
    if (loading) return "Loading tags and categories";
    return `${tags.length} tags, ${categories.length} categories`;
  }, [loading, tags.length, categories.length]);

  async function createTag(name: string) {
    const existing = findByName(tags, name);
    if (existing) {
      toast.success("Tag already exists");
      return;
    }
    await upsertTag(name.trim());
    toast.success("Tag added");
  }

  async function createCategory(name: string) {
    const existing = findByName(categories, name);
    if (existing) {
      toast.success("Category already exists");
      return;
    }
    await upsertCategory(name.trim());
    toast.success("Category added");
  }

  async function onRenameTag(id: string, name: string) {
    const clash = findByName(
      tags.filter((t) => t.id !== id),
      name,
    );
    if (clash) {
      toast.error("A tag with that name already exists");
      return;
    }
    await renameTag(id, name);
    toast.success("Tag renamed");
  }

  async function onRenameCategory(id: string, name: string) {
    const clash = findByName(
      categories.filter((c) => c.id !== id),
      name,
    );
    if (clash) {
      toast.error("A category with that name already exists");
      return;
    }
    await renameCategory(id, name);
    toast.success("Category renamed");
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === "tag") {
        await removeTag(pendingDelete.id);
        toast.success("Tag deleted");
      } else {
        await removeCategory(pendingDelete.id);
        toast.success("Category deleted");
      }
      setPendingDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="sr-only" role="status" aria-atomic="true">
        {statusLabel}
      </p>
      <p className="text-sm text-muted-foreground">
        Tags and categories for filtering and editing tasks. Changes save locally, then sync.
      </p>

      <div className="overflow-hidden rounded-xl border border-border bg-card md:grid md:grid-cols-2 md:divide-x md:divide-border">
        <MetaSection
          kind="tag"
          title="Tags"
          items={tags}
          usage={tagUsage}
          loading={loading}
          onCreate={createTag}
          onRename={onRenameTag}
          onRequestDelete={(item) =>
            setPendingDelete({
              kind: "tag",
              id: item.id,
              name: item.name,
              usedBy: tagUsage[item.id] ?? 0,
            })
          }
        />
        <div className="border-t border-border md:border-t-0">
          <MetaSection
            kind="category"
            title="Categories"
            items={categories}
            usage={categoryUsage}
            loading={loading}
            onCreate={createCategory}
            onRename={onRenameCategory}
            onRequestDelete={(item) =>
              setPendingDelete({
                kind: "category",
                id: item.id,
                name: item.name,
                usedBy: categoryUsage[item.id] ?? 0,
              })
            }
          />
        </div>
      </div>

      <Dialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!deleting && !open) setPendingDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pr-10">
            <DialogTitle>
              Delete {pendingDelete?.kind === "category" ? "category" : "tag"}?
            </DialogTitle>
            <DialogDescription>
              {pendingDelete ? (
                <>
                  Soft-delete{" "}
                  <span className="font-medium text-foreground">{pendingDelete.name}</span> on
                  this device
                  {pendingDelete.usedBy > 0
                    ? ` (used on ${pendingDelete.usedBy} task${pendingDelete.usedBy === 1 ? "" : "s"})`
                    : ""}
                  . Synced devices pick this up on the next sync. Tasks keep their IDs until you
                  edit them.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              Keep
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
