import { useEffect, useMemo, useState, type ReactNode } from "react";

function useIsDesktopTable() {
  const [desktop, setDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(min-width: 760px)").matches
      : true,
  );
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 760px)");
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return desktop;
}

export function csvCell(raw: unknown): string {
  const s = String(raw ?? "");
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR).
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function exportCsv(filename: string, headers: string[], rows: unknown[][]) {
  if (typeof document === "undefined") return;
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type Column<T> = {
  key: string;
  label: string;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => unknown;
  render: (row: T) => ReactNode;
  hideable?: boolean;
};

export function AdminTable<T extends { id: string }>({
  rows,
  columns,
  searchText,
  statusOptions,
  getStatus,
  exportName,
  pageSize = 10,
  emptyLabel = "No matching records.",
  renderCard,
}: {
  rows: T[];
  columns: Column<T>[];
  searchText: (row: T) => string;
  statusOptions?: string[];
  getStatus?: (row: T) => string;
  exportName?: string;
  pageSize?: number;
  emptyLabel?: string;
  renderCard: (row: T) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sortKey, setSortKey] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [hidden, setHidden] = useState<string[]>([]);
  const isDesktop = useIsDesktopTable();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((row) => {
      if (status !== "all" && getStatus && getStatus(row) !== status) return false;
      if (q && !searchText(row).toLowerCase().includes(q)) return false;
      return true;
    });
    const col = columns.find((c) => c.key === sortKey);
    if (col?.sortValue) {
      const sv = col.sortValue;
      list = [...list].sort((a, b) => {
        const av = sv(a);
        const bv = sv(b);
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, query, status, sortKey, sortDir, columns, searchText, getStatus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const visibleCols = columns.filter((c) => !hidden.includes(c.key));

  function toggleSort(key: string) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function toggleCol(key: string) {
    setHidden((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  return (
    <div className="adm-main">
      <div className="adm-toolbar">
        <input
          type="search"
          aria-label="Search records"
          placeholder="Search…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        {statusOptions && getStatus && (
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All statuses</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        {exportName && (
          <button
            type="button"
            className="adm-btn"
            disabled={filtered.length === 0}
            onClick={() =>
              exportCsv(
                exportName,
                visibleCols.map((c) => c.label),
                filtered.map((r) =>
                  visibleCols.map((c) => (c.csvValue ? c.csvValue(r) : "")),
                ),
              )
            }
          >
            Export CSV ({filtered.length})
          </button>
        )}
        {columns.some((c) => c.hideable) && (
          <details className="adm-desktop-only">
            <summary className="adm-btn" style={{ listStyle: "none" }}>
              Columns
            </summary>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", marginTop: "0.4rem" }}>
              {columns
                .filter((c) => c.hideable)
                .map((c) => (
                  <label key={c.key} style={{ display: "inline-flex", gap: "0.3rem", fontSize: "0.78rem" }}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(c.key)}
                      onChange={() => toggleCol(c.key)}
                    />
                    {c.label}
                  </label>
                ))}
            </div>
          </details>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="adm-card-sub">{emptyLabel}</p>
      ) : (
        <>
          {isDesktop ? (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    {visibleCols.map((c) => (
                      <th key={c.key}>
                        {c.sortValue ? (
                          <button
                            type="button"
                            className="adm-sort-btn"
                            onClick={() => toggleSort(c.key)}
                          >
                            {c.label}
                            {sortKey === c.key ? (sortDir === "asc" ? " (asc)" : " (desc)") : ""}
                          </button>
                        ) : (
                          c.label
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slice.map((row) => (
                    <tr key={row.id}>
                      {visibleCols.map((c) => (
                        <td key={c.key}>{c.render(row)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="adm-record-cards">
              {slice.map((row) => (
                <article className="adm-record-card" key={row.id}>
                  {renderCard(row)}
                </article>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="adm-toolbar" style={{ justifyContent: "space-between" }}>
              <span className="adm-card-sub">
                Page {safePage + 1} of {totalPages} ({filtered.length} records)
              </span>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  className="adm-btn"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
