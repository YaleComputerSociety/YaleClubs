import { Compass, Sparkles, Utensils, type LucideIcon } from "lucide-react";
import { Tag } from "@/lib/models/Event";

/** The event filters: All, or events with one tag. */
const FILTERS: { tag: Tag | null; label: string; Icon: LucideIcon }[] = [
  { tag: null, label: "All", Icon: Compass },
  { tag: Tag.FreeFood, label: "Free Food", Icon: Utensils },
  { tag: Tag.Showcase, label: "Showcase", Icon: Sparkles },
];

export default function EventFilters({
  selectedTag,
  setSelectedTag,
}: {
  selectedTag: Tag | null;
  setSelectedTag: (tag: Tag | null) => void;
}) {
  return (
    <div className="events-filters" role="group" aria-label="Filter events">
      {FILTERS.map(({ tag, label, Icon }) => (
        <button
          key={label}
          type="button"
          className="events-filter"
          aria-pressed={selectedTag === tag}
          onClick={() => setSelectedTag(tag)}
        >
          <Icon size={14} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
