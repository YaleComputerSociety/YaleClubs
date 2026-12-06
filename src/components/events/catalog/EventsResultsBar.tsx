import { Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from "@heroui/react";
import { Check } from "lucide-react";

export type EventSort = "soonest" | "alphabetical";
const SORT_LABELS: Record<EventSort, string> = { soonest: "Soonest", alphabetical: "A to Z" };
const isEventSort = (value: unknown): value is EventSort => value === "soonest" || value === "alphabetical";

/** "Showing 40 of 67 events" and the sort menu, styled like Discover's. */
export default function EventsResultsBar({
  shown,
  total,
  sort,
  setSort,
}: {
  shown: number;
  total: number;
  sort: EventSort;
  setSort: (sort: EventSort) => void;
}) {
  return (
    <div className="meta-row">
      <span>
        Showing {shown} of {total} events
      </span>
      <div className="sort">
        <Dropdown placement="bottom-end" classNames={{ content: "club-sort-popover" }}>
          <DropdownTrigger>
            <button className="club-sort-trigger" aria-label={`Sort by: ${SORT_LABELS[sort]}`}>
              <span>Sort: {SORT_LABELS[sort]}</span>
              <span className="club-sort-arrow" aria-hidden="true">
                ↓
              </span>
            </button>
          </DropdownTrigger>
          <DropdownMenu
            aria-label="Sort events"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={new Set([sort])}
            onAction={(key) => isEventSort(key) && setSort(key)}
            className="club-sort-menu"
            itemClasses={{ base: "club-sort-option", title: "club-sort-option-title" }}
            hideSelectedIcon
          >
            {(Object.keys(SORT_LABELS) as EventSort[]).map((key) => (
              <DropdownItem
                key={key}
                textValue={SORT_LABELS[key]}
                endContent={
                  <Check size={15} aria-hidden="true" style={{ visibility: sort === key ? "visible" : "hidden" }} />
                }
              >
                {SORT_LABELS[key]}
              </DropdownItem>
            ))}
          </DropdownMenu>
        </Dropdown>
      </div>
    </div>
  );
}
