export type WorkspaceView = "overview" | "table" | "list" | "board";
export type TrackingStatus = "explore" | "shortlist" | "target" | "skip";
export type ListGroupBy = "instansi" | "peluang" | "status";

export interface WorkspacePreferences {
  activeView: WorkspaceView;
  sidebarCollapsed: boolean;
  listGroupBy: ListGroupBy;
  statuses: Record<string, TrackingStatus>;
  notes: Record<string, string>;
}

const PREFS_KEY = "cpns_rpl_workspace_v1";

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  activeView: "overview",
  sidebarCollapsed: false,
  listGroupBy: "instansi",
  statuses: {},
  notes: {},
};

export const TRACKING_STATUS_META: Record<
  TrackingStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotColorVar: string;
    description: string;
  }
> = {
  target: {
    label: "Target Utama",
    shortLabel: "Target",
    badgeClass: "badge-success",
    dotColorVar: "var(--tone-success-fg)",
    description: "Pilihan prioritas utama untuk dilamar",
  },
  shortlist: {
    label: "Dipertimbangkan",
    shortLabel: "Shortlist",
    badgeClass: "badge-info",
    dotColorVar: "var(--tone-info-fg)",
    description: "Kandidat kuat yang sedang dibandingkan",
  },
  explore: {
    label: "Belum Ditinjau",
    shortLabel: "Eksplorasi",
    badgeClass: "badge-neutral",
    dotColorVar: "var(--text-muted)",
    description: "Belum dikategorikan",
  },
  skip: {
    label: "Dilewati",
    shortLabel: "Skip",
    badgeClass: "badge-warning",
    dotColorVar: "var(--tone-warning-fg)",
    description: "Tidak sesuai preferensi lokasi atau syarat",
  },
};

export const BOARD_STATUS_ORDER: TrackingStatus[] = [
  "target",
  "shortlist",
  "explore",
  "skip",
];

/** Loads persisted UI preferences safely from localStorage. */
export function loadPreferences(): WorkspacePreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    return {
      activeView:
        parsed.activeView === "overview" ||
        parsed.activeView === "table" ||
        parsed.activeView === "list" ||
        parsed.activeView === "board"
          ? parsed.activeView
          : DEFAULT_PREFERENCES.activeView,
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      listGroupBy:
        parsed.listGroupBy === "instansi" ||
        parsed.listGroupBy === "peluang" ||
        parsed.listGroupBy === "status"
          ? parsed.listGroupBy
          : DEFAULT_PREFERENCES.listGroupBy,
      statuses:
        parsed.statuses && typeof parsed.statuses === "object"
          ? parsed.statuses
          : {},
      notes:
        parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Saves UI preferences with a 150ms debounce per DESIGN.md state convention. */
export function scheduleSavePreferences(prefs: WorkspacePreferences): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage write errors
    }
  }, 150);
}
