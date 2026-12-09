import { Badge } from "@tusk2/ui";
import { cn } from "@/lib/utils";

type TagOption = { id: string; name: string };

type TaskTagsMetaProps = {
  tagIds: string[];
  tags: TagOption[];
  /** How many named chips to show before +N. */
  maxVisible?: number;
  className?: string;
};

/** Compact tag row for list density: capped chips + +N (full list in detail Sheet). */
export function TaskTagsMeta({
  tagIds,
  tags,
  maxVisible = 2,
  className,
}: TaskTagsMetaProps) {
  const resolved = tagIds
    .map((id) => tags.find((t) => t.id === id))
    .filter((t): t is TagOption => Boolean(t));

  if (resolved.length === 0) return null;

  const visible = resolved.slice(0, maxVisible);
  const overflow = resolved.length - visible.length;
  const allNames = resolved.map((t) => t.name).join(", ");

  return (
    <div
      className={cn("flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden", className)}
      title={allNames}
      aria-label={allNames}
    >
      {visible.map((tag) => (
        <Badge
          key={tag.id}
          variant="secondary"
          className="max-w-[7rem] shrink truncate px-1.5 py-0 font-normal"
        >
          {tag.name}
        </Badge>
      ))}
      {overflow > 0 ? (
        <Badge
          variant="outline"
          className="shrink-0 px-1.5 py-0 font-normal tabular-nums"
        >
          +{overflow}
        </Badge>
      ) : null}
    </div>
  );
}
