import { useEffect, useState } from "react";
import { listLocalCategories, listLocalTags } from "../../lib/local-db";
import { subscribeStore } from "../../lib/crdt-store";
import { subscribeNewTaskRequest } from "../../lib/task-create";
import { TaskSheet } from "./task-sheet";

/** Listens for chrome "New task" and owns the create sheet (workspace-wide). */
export function TaskCreateHost() {
  const [open, setOpen] = useState(false);
  const [tags, setTags] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  async function refreshMeta() {
    setTags(await listLocalTags());
    setCategories(await listLocalCategories());
  }

  useEffect(() => {
    void refreshMeta();
    return subscribeStore(() => {
      void refreshMeta();
    });
  }, []);

  useEffect(() => {
    return subscribeNewTaskRequest(() => {
      void refreshMeta().then(() => setOpen(true));
    });
  }, []);

  return (
    <TaskSheet
      open={open}
      mode="create"
      task={null}
      tags={tags}
      categories={categories}
      onOpenChange={setOpen}
      onModeChange={() => {
        /* create host stays in create mode */
      }}
      onSaved={refreshMeta}
      onMetaChanged={refreshMeta}
      onRequestDelete={() => {
        /* no delete in create */
      }}
    />
  );
}
