import { useEffect, useRef } from "react";
import { Search } from "lucide-react";

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}

/** Centered ⌘K search. Esc, Enter, or a click outside closes it; the query is kept. */
export default function SearchPalette({
  open,
  onClose,
  query,
  onQueryChange,
  placeholder = "Find your community",
  label = "Search communities",
}: SearchPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog.showModal();
    inputRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="search-palette"
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        // Clicks on the backdrop land on the dialog element itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              // Esc closes (keeping the query) instead of the search input's native clear.
              if (event.key === "Enter" || event.key === "Escape") {
                event.preventDefault();
                onClose();
              }
            }}
            placeholder={placeholder}
            aria-label={label}
            autoComplete="off"
          />
          <kbd>esc</kbd>
        </label>
      )}
    </dialog>
  );
}
