import type { TaskProjection } from "@tusk2/shared";

function taskFingerprint(task: TaskProjection) {
  return [
    task.id,
    task.updatedAt,
    task.title,
    task.description,
    task.status,
    String(task.progress),
    task.categoryId ?? "",
    task.tagIds.join(","),
    task.attachments.map((a) => a.hash).join(","),
  ].join("\u001f");
}

export function fingerprintTasks(items: TaskProjection[]) {
  return items.map(taskFingerprint).sort().join("\u001e");
}

export function changedTaskIds(before: TaskProjection[], after: TaskProjection[]) {
  const prev = new Map(before.map((task) => [task.id, taskFingerprint(task)]));
  const next = new Map(after.map((task) => [task.id, taskFingerprint(task)]));
  const ids = new Set<string>();
  for (const [id, fingerprint] of next) {
    if (prev.get(id) !== fingerprint) ids.add(id);
  }
  for (const id of prev.keys()) {
    if (!next.has(id)) ids.add(id);
  }
  return [...ids];
}
