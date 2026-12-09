import { Button, Input, Label, toast } from "@tusk2/ui";
import { useState } from "react";
import { upsertCategory, upsertTag } from "../../lib/crdt-store";

type TaskOrganizeProps = {
  onChanged: () => Promise<void>;
};

export function TaskOrganize({ onChanged }: TaskOrganizeProps) {
  const [tagName, setTagName] = useState("");
  const [categoryName, setCategoryName] = useState("");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">Organize</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage tags and categories used when filtering and editing tasks.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="organize-tags" className="flex flex-col gap-3">
          <h3 id="organize-tags" className="text-sm font-medium">
            Tags
          </h3>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Label htmlFor="new-tag">New tag</Label>
              <Input
                id="new-tag"
                placeholder="e.g. work"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              className="shrink-0 sm:min-w-28"
              onClick={async () => {
                if (!tagName.trim()) return;
                try {
                  await upsertTag(tagName.trim());
                  setTagName("");
                  toast.success("Tag added");
                  await onChanged();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to add tag");
                }
              }}
            >
              Add tag
            </Button>
          </div>
        </section>

        <section aria-labelledby="organize-categories" className="flex flex-col gap-3">
          <h3 id="organize-categories" className="text-sm font-medium">
            Categories
          </h3>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Label htmlFor="new-category">New category</Label>
              <Input
                id="new-category"
                placeholder="e.g. personal"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              className="shrink-0 sm:min-w-28"
              onClick={async () => {
                if (!categoryName.trim()) return;
                try {
                  await upsertCategory(categoryName.trim());
                  setCategoryName("");
                  toast.success("Category added");
                  await onChanged();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to add category");
                }
              }}
            >
              Add category
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
