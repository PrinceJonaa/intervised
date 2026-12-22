import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

export type CommandItem = {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  run: () => void;
};

export function CommandCenter({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    } else if (openerRef.current) {
      openerRef.current.focus?.();
      openerRef.current = null;
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 16);
    return items
      .filter((item) =>
        `${item.label} ${item.group} ${item.keywords ?? ""}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 20);
  }, [items, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  function choose(item: CommandItem) {
    onClose();
    item.run();
  }

  return (
    <div
      className="adm-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Universal command center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="adm-sheet"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter" && filtered[active]) {
            e.preventDefault();
            choose(filtered[active]);
          }
        }}
      >
        <div className="adm-sheet-head">
          <strong>Command Center</strong>
          <button
            type="button"
            className="pwa-icon-btn"
            aria-label="Close command center"
            onClick={onClose}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <input
          ref={inputRef}
          className="cmd-input"
          type="search"
          placeholder="Jump to a section, project, inquiry, or action…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="cmd-list" role="listbox" aria-label="Commands">
          {filtered.length === 0 ? (
            <p className="adm-card-sub" style={{ padding: "0.75rem" }}>
              No matching authorized actions or records.
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === active}
                data-active={idx === active ? "true" : "false"}
                className="cmd-item"
                onMouseEnter={() => setActive(idx)}
                onClick={() => choose(item)}
              >
                <span>{item.label}</span>
                <small>{item.group}</small>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
