import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "@tusk2/ui";
import {
  MAX_ATTACHMENTS_PER_TASK,
  type AttachmentMeta,
  type TaskProjection,
  type TaskStatus,
} from "@tusk2/shared";
import { useEffect, useState, type FormEvent } from "react";
import { fetchBlobObjectUrl, prepareAttachment, removePendingBlob } from "../../lib/blobs";
import { upsertCategory, upsertTag, upsertTask } from "../../lib/crdt-store";
import { TaskAttachmentMeta } from "./task-attachment-meta";
import { TaskProgress } from "./task-progress";
import { TaskStatusBadge } from "./task-status-badge";

export type TaskSheetMode = "create" | "detail" | "edit";

type TagOption = { id: string; name: string };
type CategoryOption = { id: string; name: string };

const NEW_CATEGORY_VALUE = "__new_category__";

function findByName<T extends { id: string; name: string }>(items: T[], name: string) {
  const needle = name.trim().toLowerCase();
  return items.find((item) => item.name.trim().toLowerCase() === needle);
}

export type TaskSheetProps = {
  open: boolean;
  mode: TaskSheetMode;
  task: TaskProjection | null;
  tags: TagOption[];
  categories: CategoryOption[];
  onOpenChange: (open: boolean) => void;
  onModeChange: (mode: TaskSheetMode) => void;
  onSaved: () => Promise<void>;
  /** Refresh tag/category lists after inline create (keep sheet open). */
  onMetaChanged: () => Promise<void>;
  onRequestDelete: (task: TaskProjection) => void;
};

function categoryName(
  categories: CategoryOption[],
  categoryId: string | null | undefined,
) {
  if (!categoryId) return "None";
  return categories.find((c) => c.id === categoryId)?.name ?? "None";
}

/** One Sheet: create | detail | edit — never stacked drawers. */
export function TaskSheet({
  open,
  mode,
  task,
  tags,
  categories,
  onOpenChange,
  onModeChange,
  onSaved,
  onMetaChanged,
  onRequestDelete,
}: TaskSheetProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState<TaskStatus>("todo");
  const [progress, setProgress] = useState("0");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState<string>("none");
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [attaching, setAttaching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [localTags, setLocalTags] = useState(tags);
  const [localCategories, setLocalCategories] = useState(categories);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [showNewTag, setShowNewTag] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [creatingTag, setCreatingTag] = useState(false);

  const isForm = mode === "create" || mode === "edit";
  const editing = mode === "edit" ? task : null;

  useEffect(() => {
    setLocalTags(tags);
  }, [tags]);

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && task) {
      setTitle(task.title);
      setDescription(task.description);
      setTaskStatus(task.status);
      setProgress(String(task.progress ?? 0));
      setSelectedTagIds([...task.tagIds]);
      setCategoryId(task.categoryId ?? "none");
      setAttachments([...(task.attachments ?? [])]);
    } else if (mode === "create") {
      setTitle("");
      setDescription("");
      setTaskStatus("todo");
      setProgress("0");
      setSelectedTagIds([]);
      setCategoryId("none");
      setAttachments([]);
    }
    setFormError(null);
    setSaving(false);
    setShowNewCategory(false);
    setNewCategoryName("");
    setShowNewTag(false);
    setNewTagName("");
  }, [open, mode, task]);

  useEffect(() => {
    let cancelled = false;
    const urls: Record<string, string> = {};
    const source =
      mode === "detail" && task
        ? (task.attachments ?? [])
        : isForm
          ? attachments
          : [];

    async function loadPreviews() {
      for (const att of source) {
        try {
          const url = await fetchBlobObjectUrl(att.hash);
          if (url && !cancelled) urls[att.hash] = url;
        } catch {
          // ignore missing preview
        }
      }
      if (!cancelled) {
        setPreviewUrls((prev) => {
          for (const u of Object.values(prev)) URL.revokeObjectURL(u);
          return urls;
        });
      } else {
        for (const u of Object.values(urls)) URL.revokeObjectURL(u);
      }
    }

    void loadPreviews();
    return () => {
      cancelled = true;
    };
  }, [mode, task, attachments, isForm]);

  async function onAddAttachment(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setAttaching(true);
    try {
      const { meta, objectUrl, uploaded } = await prepareAttachment(file, attachments.length);
      setAttachments((prev) => {
        if (prev.some((a) => a.hash === meta.hash)) return prev;
        return [...prev, meta];
      });
      setPreviewUrls((prev) => ({ ...prev, [meta.hash]: objectUrl }));
      toast.success(
        uploaded
          ? "Image attached and saved to server"
          : "Image attached (will upload on next sync)",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Attach failed");
    } finally {
      setAttaching(false);
    }
  }

  async function onRemoveAttachment(hash: string) {
    setAttachments((prev) => prev.filter((a) => a.hash !== hash));
    setPreviewUrls((prev) => {
      const next = { ...prev };
      if (next[hash]) {
        URL.revokeObjectURL(next[hash]!);
        delete next[hash];
      }
      return next;
    });
    await removePendingBlob(hash);
  }

  async function onSave(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError("Title is required");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await upsertTask({
        id: editing?.id,
        title: trimmed,
        description: description ?? "",
        status: taskStatus,
        progress: Number(progress) || 0,
        tagIds: selectedTagIds,
        categoryId: categoryId === "none" ? null : categoryId,
        attachments,
      });
      toast.success(mode === "edit" ? "Task updated" : "Task created");
      await onSaved();
      if (mode === "edit") {
        onModeChange("detail");
      } else {
        onOpenChange(false);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      console.error("onSave failed", err);
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  function onCancelForm() {
    if (saving) return;
    if (mode === "edit" && task) {
      onModeChange("detail");
      return;
    }
    onOpenChange(false);
  }

  async function onCreateCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    setCreatingCategory(true);
    try {
      const existing = findByName(localCategories, name);
      if (existing) {
        setCategoryId(existing.id);
        toast.success("Category selected");
      } else {
        const id = await upsertCategory(name);
        setLocalCategories((prev) =>
          prev.some((c) => c.id === id) ? prev : [...prev, { id, name }],
        );
        setCategoryId(id);
        toast.success("Category added");
        await onMetaChanged();
      }
      setNewCategoryName("");
      setShowNewCategory(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add category");
    } finally {
      setCreatingCategory(false);
    }
  }

  async function onCreateTag() {
    const name = newTagName.trim();
    if (!name) return;
    setCreatingTag(true);
    try {
      const existing = findByName(localTags, name);
      if (existing) {
        setSelectedTagIds((ids) =>
          ids.includes(existing.id) ? ids : [...ids, existing.id],
        );
        toast.success("Tag selected");
      } else {
        const id = await upsertTag(name);
        setLocalTags((prev) =>
          prev.some((t) => t.id === id) ? prev : [...prev, { id, name }],
        );
        setSelectedTagIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
        toast.success("Tag added");
        await onMetaChanged();
      }
      setNewTagName("");
      setShowNewTag(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add tag");
    } finally {
      setCreatingTag(false);
    }
  }

  const sheetTitle =
    mode === "create" ? "New task" : mode === "edit" ? "Edit task" : (task?.title ?? "Task");
  const sheetDescription =
    mode === "detail"
      ? "Task details. Edit to change fields."
      : "Saved locally first, then synced when online.";

  const titleErrorId = "task-sheet-title-error";
  const detailAttachments = task?.attachments ?? [];

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:max-w-full sm:data-[side=right]:max-w-full md:data-[side=right]:w-1/2 md:data-[side=right]:max-w-[50vw]"
        showCloseButton={!saving}
      >
        <SheetHeader className="border-b border-border pr-12">
          <SheetTitle className="truncate pr-2">{sheetTitle}</SheetTitle>
          <SheetDescription>{sheetDescription}</SheetDescription>
        </SheetHeader>

        {mode === "detail" && task ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
            <div className="flex min-w-0 flex-col gap-4 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStatusBadge status={task.status} />
                <TaskAttachmentMeta count={detailAttachments.length} />
              </div>
              <TaskProgress value={task.progress} size="md" />
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-muted-foreground">Description</p>
                <p className="min-w-0 whitespace-pre-wrap wrap-anywhere text-sm text-foreground">
                  {task.description.trim() ? task.description : "No description."}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Category</p>
                  <p className="text-sm">{categoryName(localCategories, task.categoryId)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Updated</p>
                  <p className="text-sm">{new Date(task.updatedAt).toLocaleString()}</p>
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">Tags</p>
                {task.tagIds.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tags</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {task.tagIds.map((id) => {
                      const tag = localTags.find((t) => t.id === id);
                      return tag ? (
                        <span
                          key={id}
                          className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs"
                        >
                          {tag.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </div>
              {detailAttachments.length > 0 ? (
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">Images</p>
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {detailAttachments.map((att) => (
                      <li
                        key={att.hash}
                        className="overflow-hidden rounded-md border border-border bg-muted/40"
                      >
                        {previewUrls[att.hash] ? (
                          <img
                            src={previewUrls[att.hash]}
                            alt={att.name}
                            className="aspect-square w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center p-2 text-xs text-muted-foreground">
                            {att.name}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            <SheetFooter className="border-t border-border sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 flex-1"
                onClick={() => onModeChange("edit")}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="min-h-11 flex-1"
                onClick={() => onRequestDelete(task)}
              >
                Delete
              </Button>
            </SheetFooter>
          </div>
        ) : null}

        {isForm ? (
          <form
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            onSubmit={(e) => void onSave(e)}
            noValidate
          >
            <div className="flex min-w-0 flex-col gap-3 overflow-x-hidden overflow-y-auto p-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-sheet-title">Title</Label>
                <Input
                  id="task-sheet-title"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                  aria-invalid={!!formError && !title.trim()}
                  aria-describedby={formError && !title.trim() ? titleErrorId : undefined}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-sheet-desc">Description</Label>
                <Textarea
                  id="task-sheet-desc"
                  className="wrap-anywhere"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="task-sheet-status">Status</Label>
                  <Select
                    value={taskStatus}
                    onValueChange={(v) => setTaskStatus(v as TaskStatus)}
                  >
                    <SelectTrigger id="task-sheet-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">Todo</SelectItem>
                      <SelectItem value="doing">Doing</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="task-sheet-progress">Progress %</Label>
                  <Input
                    id="task-sheet-progress"
                    type="number"
                    min={0}
                    max={100}
                    inputMode="numeric"
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-sheet-category">Category</Label>
                <Select
                  value={showNewCategory ? NEW_CATEGORY_VALUE : categoryId}
                  onValueChange={(v) => {
                    if (v === NEW_CATEGORY_VALUE) {
                      setShowNewCategory(true);
                      return;
                    }
                    setShowNewCategory(false);
                    setCategoryId(v);
                  }}
                >
                  <SelectTrigger id="task-sheet-category">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {localCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                    <SelectItem value={NEW_CATEGORY_VALUE}>New category…</SelectItem>
                  </SelectContent>
                </Select>
                {showNewCategory ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <Label htmlFor="task-sheet-new-category" className="sr-only">
                        New category name
                      </Label>
                      <Input
                        id="task-sheet-new-category"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Category name"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void onCreateCategory();
                          }
                        }}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-10"
                        disabled={creatingCategory}
                        onClick={() => {
                          setShowNewCategory(false);
                          setNewCategoryName("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-10"
                        disabled={creatingCategory || !newCategoryName.trim()}
                        onClick={() => void onCreateCategory()}
                      >
                        {creatingCategory ? "Adding…" : "Add"}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label id="task-sheet-tags-label">Tags</Label>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-labelledby="task-sheet-tags-label"
                >
                  {localTags.map((tag) => {
                    const on = selectedTagIds.includes(tag.id);
                    return (
                      <Button
                        key={tag.id}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        aria-pressed={on}
                        onClick={() =>
                          setSelectedTagIds((ids) =>
                            on ? ids.filter((x) => x !== tag.id) : [...ids, tag.id],
                          )
                        }
                      >
                        {tag.name}
                      </Button>
                    );
                  })}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-expanded={showNewTag}
                    onClick={() => setShowNewTag((open) => !open)}
                  >
                    + New tag
                  </Button>
                  {localTags.length === 0 && !showNewTag ? (
                    <span className="text-xs text-muted-foreground">
                      No tags yet — create one here or in Organize.
                    </span>
                  ) : null}
                </div>
                {showNewTag ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <Label htmlFor="task-sheet-new-tag" className="sr-only">
                        New tag name
                      </Label>
                      <Input
                        id="task-sheet-new-tag"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        placeholder="Tag name"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void onCreateTag();
                          }
                        }}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-10"
                        disabled={creatingTag}
                        onClick={() => {
                          setShowNewTag(false);
                          setNewTagName("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-10"
                        disabled={creatingTag || !newTagName.trim()}
                        onClick={() => void onCreateTag()}
                      >
                        {creatingTag ? "Adding…" : "Add"}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="task-sheet-attach">
                  Images (JPEG/PNG/WebP, ≤5MB, max {MAX_ATTACHMENTS_PER_TASK})
                </Label>
                <Input
                  id="task-sheet-attach"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={attaching || attachments.length >= MAX_ATTACHMENTS_PER_TASK}
                  onChange={(e) => {
                    void onAddAttachment(e.target.files);
                    e.target.value = "";
                  }}
                />
                {attachments.length > 0 ? (
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {attachments.map((att) => (
                      <li
                        key={att.hash}
                        className="relative border border-border bg-muted/40 p-1"
                      >
                        {previewUrls[att.hash] ? (
                          <img
                            src={previewUrls[att.hash]}
                            alt={att.name}
                            className="aspect-square w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                            {att.name}
                          </div>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="mt-1 w-full"
                          onClick={() => void onRemoveAttachment(att.hash)}
                        >
                          Remove
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {formError ? (
                <p id={titleErrorId} className="text-sm text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}
            </div>
            <SheetFooter className="border-t border-border sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 flex-1"
                disabled={saving}
                onClick={onCancelForm}
              >
                Cancel
              </Button>
              <Button className="min-h-11 flex-1" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </SheetFooter>
          </form>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
