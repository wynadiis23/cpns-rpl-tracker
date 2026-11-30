import { getInstansiAvatar } from "../lib/format";
import type { WorkspaceView } from "../lib/preferences";
import type { ThemeMode } from "../lib/theme";
import type { FormasiStats } from "../types";
import { Icon } from "./Icon";

interface SidebarProps {
  activeView: WorkspaceView;
  instansiFilter: string;
  onlyShortlist: boolean;
  stats: FormasiStats;
  targetCount: number;
  shortlistCount: number;
  collapsed: boolean;
  mobileOpen: boolean;
  theme: ThemeMode;
  sourceLabel: string;
  onSelectView: (view: WorkspaceView, opts?: { resetShortlist?: boolean }) => void;
  onToggleShortlistFilter: () => void;
  onSelectInstansi: (instansi: string) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  activeView,
  instansiFilter,
  onlyShortlist,
  stats,
  targetCount,
  shortlistCount,
  collapsed,
  mobileOpen,
  theme,
  sourceLabel,
  onSelectView,
  onToggleShortlistFilter,
  onSelectInstansi,
  onToggleCollapse,
  onCloseMobile,
  onToggleTheme,
}: SidebarProps) {
  const savedTotal = targetCount + shortlistCount;

  return (
    <>
      <div
        className="sidebar-mobile-backdrop"
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
      />
      <aside className="sidebar" aria-label="Navigasi workspace">
        <div className="sidebar-brand">
          <div className="brand-identity">
            <span className="brand-mark" aria-hidden="true">
              CR
            </span>
            <div className="brand-text">
              <span className="brand-name">CASN RPL Tracker</span>
              <span className="brand-sub">D-IV RPL / TRPL</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title={collapsed ? "Bentangkan sidebar" : "Ciutkan sidebar"}
            aria-label={collapsed ? "Bentangkan sidebar" : "Ciutkan sidebar"}
          >
            <Icon name={collapsed ? "panel-left-open" : "panel-left-close"} size={15} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <nav className="nav-section" aria-label="Navigasi utama">
            <div className="nav-section-label">Utama</div>
            <button
              type="button"
              className={`nav-item ${activeView === "overview" && !onlyShortlist ? "is-active" : ""}`}
              onClick={() => onSelectView("overview", { resetShortlist: true })}
              title="Ringkasan"
            >
              <span className="nav-item-icon">
                <Icon name="home" size={15} />
              </span>
              <span className="nav-item-label">Ringkasan</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView !== "overview" && !onlyShortlist && instansiFilter === "ALL" ? "is-active" : ""}`}
              onClick={() => {
                onSelectInstansi("ALL");
                onSelectView(activeView === "overview" ? "table" : activeView, {
                  resetShortlist: true,
                });
              }}
              title="Semua Formasi"
            >
              <span className="nav-item-icon">
                <Icon name="layers" size={15} />
              </span>
              <span className="nav-item-label">Semua Formasi</span>
              <span className="nav-item-count">{stats.total_formasi}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${onlyShortlist ? "is-active" : ""}`}
              onClick={onToggleShortlistFilter}
              title="Pilihan & Target Saya"
            >
              <span className="nav-item-icon">
                <Icon name="bookmark" size={15} />
              </span>
              <span className="nav-item-label">Pilihan Saya</span>
              <span className="nav-item-count">{savedTotal}</span>
            </button>
          </nav>

          <nav className="nav-section" aria-label="Tampilan data">
            <div className="nav-section-label">Tampilan</div>
            <button
              type="button"
              className={`nav-item ${activeView === "table" ? "is-active" : ""}`}
              onClick={() => onSelectView("table")}
              title="Tampilan Tabel"
            >
              <span className="nav-item-icon">
                <Icon name="table" size={15} />
              </span>
              <span className="nav-item-label">Tabel</span>
            </button>
            <button
              type="button"
              className={`nav-item ${activeView === "list" ? "is-active" : ""}`}
              onClick={() => onSelectView("list")}
              title="Tampilan Daftar"
            >
              <span className="nav-item-icon">
                <Icon name="list" size={15} />
              </span>
              <span className="nav-item-label">Daftar</span>
            </button>
            <button
              type="button"
              className={`nav-item ${activeView === "board" ? "is-active" : ""}`}
              onClick={() => onSelectView("board")}
              title="Tampilan Papan Kanban"
            >
              <span className="nav-item-icon">
                <Icon name="kanban" size={15} />
              </span>
              <span className="nav-item-label">Papan</span>
            </button>
          </nav>

          {stats.by_instansi.length > 0 && (
            <nav className="nav-section" aria-label="Filter instansi">
              <div className="nav-section-label">Instansi</div>
              {stats.by_instansi.slice(0, 12).map((row) => {
                const av = getInstansiAvatar(row.instansi);
                const isActive = instansiFilter === row.instansi;
                return (
                  <button
                    key={row.instansi}
                    type="button"
                    className={`nav-item ${isActive ? "is-active" : ""}`}
                    onClick={() => {
                      onSelectInstansi(isActive ? "ALL" : row.instansi);
                      if (activeView === "overview") {
                        onSelectView("table");
                      }
                    }}
                    title={`${row.instansi} (${row.count} formasi · ${row.kuota} kuota)`}
                  >
                    <span className="nav-item-icon">
                      <span
                        className="instansi-dot"
                        style={{ backgroundColor: av.dotColor }}
                      />
                    </span>
                    <span className="nav-item-label">{row.instansi}</span>
                    <span className="nav-item-count">{row.count}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-footer-row">
            <div className="sidebar-footer-meta">
              <span>Sumber Data</span>
              <strong>{sourceLabel}</strong>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={onToggleTheme}
              title={theme === "light" ? "Aktifkan Mode Gelap" : "Aktifkan Mode Terang"}
              aria-label={theme === "light" ? "Aktifkan Mode Gelap" : "Aktifkan Mode Terang"}
            >
              <Icon name={theme === "light" ? "moon" : "sun"} size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
