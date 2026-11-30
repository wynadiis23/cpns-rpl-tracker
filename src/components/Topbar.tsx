import type { WorkspaceView } from "../lib/preferences";
import { Icon } from "./Icon";

interface TopbarProps {
  activeView: WorkspaceView;
  instansiFilter: string;
  onlyShortlist: boolean;
  canResetCache: boolean;
  exportCount: number;
  syncing: boolean;
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onResetCache: () => void;
  onExportCsv: () => void;
  onSync: () => void;
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  overview: "Ringkasan",
  table: "Tabel Formasi",
  list: "Daftar Terkelompok",
  board: "Papan Pilihan",
};

export function Topbar({
  activeView,
  instansiFilter,
  onlyShortlist,
  canResetCache,
  exportCount,
  syncing,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onResetCache,
  onExportCsv,
  onSync,
}: TopbarProps) {
  const crumbTitle = onlyShortlist
    ? "Pilihan Saya"
    : instansiFilter !== "ALL"
      ? instansiFilter
      : VIEW_LABELS[activeView];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn btn-ghost btn-icon mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
        >
          <Icon name="menu" size={16} />
        </button>

        <nav className="breadcrumb" aria-label="Breadcrumb">
          <span className="breadcrumb-root">CASN Nasional</span>
          <span className="breadcrumb-sep">
            <Icon name="chevron-right" size={13} />
          </span>
          <span className="breadcrumb-current">{crumbTitle}</span>
        </nav>
      </div>

      <div className="topbar-center">
        <button
          type="button"
          className="cmd-trigger"
          onClick={onOpenCommandPalette}
          title="Buka Command Palette (Ctrl+K)"
        >
          <span className="cmd-trigger-left">
            <Icon name="search" size={14} />
            <span className="cmd-trigger-text">Cari formasi atau perintah…</span>
          </span>
          <kbd className="kbd">Ctrl+K</kbd>
        </button>
      </div>

      <div className="topbar-right">
        {canResetCache && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResetCache}
            disabled={syncing}
            title="Hapus cache browser dan kembali ke snapshot statis"
          >
            <Icon name="rotate-ccw" size={14} />
            <span className="list-row-hide-sm">Reset Cache</span>
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onExportCsv}
          disabled={exportCount === 0}
          title={`Ekspor ${exportCount} formasi ke CSV`}
        >
          <Icon name="download" size={14} />
          <span className="list-row-hide-sm">Ekspor ({exportCount})</span>
        </button>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onSync}
          disabled={syncing}
        >
          <Icon name="refresh-cw" size={14} className={syncing ? "is-spinning" : undefined} />
          <span className="sync-label-full">
            {syncing ? "Menyinkronkan…" : "Sinkronkan BKN"}
          </span>
          <span className="sync-label-short">
            {syncing ? "Sinkron…" : "Sinkron"}
          </span>
        </button>
      </div>
    </header>
  );
}
