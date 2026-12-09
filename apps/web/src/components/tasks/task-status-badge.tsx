import { Badge } from "@tusk2/ui";
import type { TaskStatus } from "@tusk2/shared";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<TaskStatus, string> = {
  todo: "border-border bg-muted text-muted-foreground",
  doing:
    "border-sky-500/25 bg-sky-500/10 text-sky-800 dark:text-sky-300",
  done:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "Todo",
  doing: "Doing",
  done: "Done",
};

type TaskStatusBadgeProps = {
  status: TaskStatus;
  className?: string;
};

/** Soft semantic status badge — color supports the label, never replaces it. */
export function TaskStatusBadge({ status, className }: TaskStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", STATUS_CLASS[status], className)}
    >
      {STATUS_LABEL[status]}
    </Badge>
  );
}
