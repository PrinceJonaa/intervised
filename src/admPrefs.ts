import { useCallback, useEffect, useState } from "react";

export type DateRange = "7d" | "30d" | "90d" | "all";
export type AdmPrefs = {
  sidebarOpen: boolean;
  density: "comfortable" | "compact";
  dateRange: DateRange;
  projectsView: "board" | "table";
  showCharts: boolean;
  showActivity: boolean;
};

export const DEFAULT_ADM_PREFS: AdmPrefs = {
  sidebarOpen: true,
  density: "comfortable",
  dateRange: "30d",
  projectsView: "board",
  showCharts: true,
  showActivity: true,
};

const STORAGE_KEY = "intervised.adm.prefs.v1";

function loadPrefs(): AdmPrefs {
  if (typeof window === "undefined") return DEFAULT_ADM_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ADM_PREFS;
    const parsed = JSON.parse(raw) as Partial<AdmPrefs>;
    return {
      sidebarOpen:
        typeof parsed.sidebarOpen === "boolean"
          ? parsed.sidebarOpen
          : DEFAULT_ADM_PREFS.sidebarOpen,
      density: parsed.density === "compact" ? "compact" : "comfortable",
      dateRange:
        parsed.dateRange === "7d" ||
        parsed.dateRange === "30d" ||
        parsed.dateRange === "90d" ||
        parsed.dateRange === "all"
          ? parsed.dateRange
          : DEFAULT_ADM_PREFS.dateRange,
      projectsView: parsed.projectsView === "table" ? "table" : "board",
      showCharts:
        typeof parsed.showCharts === "boolean"
          ? parsed.showCharts
          : DEFAULT_ADM_PREFS.showCharts,
      showActivity:
        typeof parsed.showActivity === "boolean"
          ? parsed.showActivity
          : DEFAULT_ADM_PREFS.showActivity,
    };
  } catch {
    return DEFAULT_ADM_PREFS;
  }
}

export function useAdmPrefs() {
  const [prefs, setPrefs] = useState<AdmPrefs>(() => loadPrefs());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage denial.
    }
  }, [prefs]);

  const update = useCallback((patch: Partial<AdmPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const reset = useCallback(() => {
    setPrefs(DEFAULT_ADM_PREFS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage denial.
    }
  }, []);

  return { prefs, update, reset };
}

export function isWithinRange(dateInput: string | number, range: DateRange): boolean {
  if (range === "all") return true;
  const ts = typeof dateInput === "number" ? dateInput : Date.parse(dateInput);
  if (!Number.isFinite(ts)) return true;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return Date.now() - ts <= days * 86400 * 1000;
}
