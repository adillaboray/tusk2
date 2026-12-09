import { RiFilter3Line } from "@remixicon/react";
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tusk2/ui";
import { useEffect, useId, useState } from "react";

type TagOption = { id: string; name: string };
type CategoryOption = { id: string; name: string };

export type TaskFiltersProps = {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  status: string;
  onStatusChange: (value: string) => void;
  filterTagId: string;
  onFilterTagChange: (value: string) => void;
  filterCategoryId: string;
  onFilterCategoryChange: (value: string) => void;
  tags: TagOption[];
  categories: CategoryOption[];
  hasActiveFilters: boolean;
  onClearFilters: () => void;
};

/** Compact toolbar: primary row (search + status) + progressive secondary filters. */
export function TaskFilters({
  searchInput,
  onSearchInputChange,
  status,
  onStatusChange,
  filterTagId,
  onFilterTagChange,
  filterCategoryId,
  onFilterCategoryChange,
  tags,
  categories,
  hasActiveFilters,
  onClearFilters,
}: TaskFiltersProps) {
  const secondaryId = useId();
  const secondaryActive = filterTagId !== "all" || filterCategoryId !== "all";
  const [moreOpen, setMoreOpen] = useState(secondaryActive);

  useEffect(() => {
    if (secondaryActive) setMoreOpen(true);
  }, [secondaryActive]);

  return (
    <div className="flex flex-col gap-2" role="search" aria-label="Filters">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Label htmlFor="task-search" className="sr-only">
            Search
          </Label>
          <Input
            id="task-search"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Search tasks…"
            enterKeyHint="search"
            autoComplete="off"
          />
        </div>

        <div className="flex items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-40">
            <Label htmlFor="filter-status" className="sr-only">
              Status
            </Label>
            <Select value={status} onValueChange={onStatusChange}>
              <SelectTrigger
                id="filter-status"
                aria-label="Filter by status"
                className="h-10 min-h-10"
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="todo">Todo</SelectItem>
                <SelectItem value="doing">Doing</SelectItem>
                <SelectItem value="done">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant={moreOpen || secondaryActive ? "secondary" : "outline"}
            className="h-10 min-h-10 shrink-0 gap-1.5 px-3"
            aria-expanded={moreOpen}
            aria-controls={secondaryId}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <RiFilter3Line aria-hidden className="size-4" />
            <span className="hidden sm:inline">More</span>
            {secondaryActive ? (
              <span
                className="inline-flex size-1.5 rounded-full bg-primary"
                aria-hidden
              />
            ) : null}
            <span className="sr-only">
              {moreOpen ? "Hide additional filters" : "Show additional filters"}
              {secondaryActive ? " (tag or category active)" : ""}
            </span>
          </Button>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              className="h-10 min-h-10 shrink-0"
              onClick={onClearFilters}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {moreOpen ? (
        <div
          id={secondaryId}
          className="grid gap-2 sm:grid-cols-2"
          aria-label="Additional filters"
        >
          <div>
            <Label htmlFor="filter-tag" className="sr-only">
              Tag
            </Label>
            <Select value={filterTagId} onValueChange={onFilterTagChange}>
              <SelectTrigger id="filter-tag" aria-label="Filter by tag" className="h-10 min-h-10">
                <SelectValue placeholder="Tag" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tags</SelectItem>
                {tags.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="filter-category" className="sr-only">
              Category
            </Label>
            <Select value={filterCategoryId} onValueChange={onFilterCategoryChange}>
              <SelectTrigger
                id="filter-category"
                aria-label="Filter by category"
                className="h-10 min-h-10"
              >
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}
    </div>
  );
}
