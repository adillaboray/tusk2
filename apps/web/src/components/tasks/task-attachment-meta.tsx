import { RiImageLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

type TaskAttachmentMetaProps = {
  count: number;
  className?: string;
};

/** Compact attachment count — icon + number, not a Badge mixed into tags. */
export function TaskAttachmentMeta({ count, className }: TaskAttachmentMetaProps) {
  if (count <= 0) return null;

  const label = count === 1 ? "1 image" : `${count} images`;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground",
        className,
      )}
      aria-label={label}
      title={label}
    >
      <RiImageLine aria-hidden className="size-3.5" />
      <span className="tabular-nums">{count}</span>
    </span>
  );
}
