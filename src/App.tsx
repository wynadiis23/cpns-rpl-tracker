import { useCallback, useEffect, useMemo, useState } from "react";
import { BoardView } from "./components/BoardView";
import { CommandPalette } from "./components/CommandPalette";
import { DetailDrawer } from "./components/DetailDrawer";
import { Icon } from "./components/Icon";
import { ListView } from "./components/ListView";
import { OverviewView } from "./components/OverviewView";
import { Sidebar } from "./components/Sidebar";
import { TableView } from "./components/TableView";
import { Topbar } from "./components/Topbar";
import {
  exportCsv,
  formatDateTime,
  formatRatio,
  getInstansiAvatar,
} from "./lib/format";
import {
  computeFormasiStats,
  filterAndSortFormasi,
  hydrateSnapshot,
} from "./lib/formasi";
import {
  BOARD_STATUS_ORDER,
  TRACKING_STATUS_META,
  loadPreferences,
  scheduleSavePreferences,
  type ListGroupBy,
  type TrackingStatus,
  type WorkspacePreferences,
  type WorkspaceView,
} from "./lib/preferences";
import {
  clearCachedSnapshot,
  loadCachedSnapshot,
  saveCachedSnapshot,
  type StorageBackend,
} from "./lib/storage";
import { applyTheme, getInitialTheme, type ThemeMode } from "./lib/theme";
import type { FormasiRecord, FormasiSnapshot, FormasiSort } from "./types";

type DataSourceKind = "snapshot" | StorageBackend;

interface ToastItem {
  id: number;
  type: "info" | "success" | "error";
  text: string;
}

function describeSource(source: DataSourceKind): string {
  switch (source) {
    case "indexeddb":
      return "IndexedDB";
    case "localstorage":
      return "localStorage";
    case "snapshot":
      return "Snapshot Statis";
  }
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [prefs, setPrefs] = useState<WorkspacePreferences>(() => loadPreferences());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [allRecords, setAllRecords] = useState<FormasiRecord[]>([]);
  const [syncMeta, setSyncMeta] = useState<{
    syncedAt: string;
    totalFetched: number;
    totalMatched: number;
    source: DataSourceKind;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{
    type: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [instansiFilter, setInstansiFilter] = useState("ALL");
  const [jabatanFilter, setJabatanFilter] = useState("ALL");
  const [jenisFormasiFilter, setJenisFormasiFilter] = useState("ALL");
  const [jurusanVariant, setJurusanVariant] = useState<"ALL" | "DIV_RPL" | "DIV_TRPL">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SAVED" | TrackingStatus>("ALL");
  const [sortBy, setSortBy] = useState<FormasiSort>("peluang_desc");
  const [selected, setSelected] = useState<FormasiRecord | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    scheduleSavePreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 180);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const pushToast = useCallback(
    (type: ToastItem["type"], text: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const applySnapshot = useCallback((snapshot: FormasiSnapshot, source: DataSourceKind) => {
    const hydrated = hydrateSnapshot(snapshot);
    setAllRecords(hydrated);
    setSyncMeta({
      syncedAt: snapshot.syncedAt,
      totalFetched: snapshot.totalFetched,
      totalMatched: snapshot.totalMatched,
      source,
    });
  }, []);

  const loadStaticSnapshot = useCallback(async () => {
    const res = await fetch("/data/formasi.json");
    if (!res.ok) {
      throw new Error(`Snapshot awal tidak tersedia (HTTP ${res.status}).`);
    }
    const snapshot = (await res.json()) as FormasiSnapshot;
    applySnapshot(snapshot, "snapshot");
  }, [applySnapshot]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      try {
        const cached = await loadCachedSnapshot();
        if (cancelled) return;
        if (cached) {
          applySnapshot(cached.snapshot, cached.backend);
        } else {
          await loadStaticSnapshot();
        }
      } catch (err) {
        if (!cancelled) {
          setBanner({
            type: "error",
            text:
              err instanceof Error
                ? err.message
                : "Gagal memuat data awal. Coba klik Sinkronkan BKN.",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot, loadStaticSnapshot]);

  const stats = useMemo(() => computeFormasiStats(allRecords), [allRecords]);

  const baseFilteredItems = useMemo(
    () =>
      filterAndSortFormasi(allRecords, {
        q: debouncedSearch,
        instansi: instansiFilter,
        jabatan: jabatanFilter,
        jenis_formasi: jenisFormasiFilter,
        jurusan_variant: jurusanVariant,
        sort: sortBy,
      }),
    [
      allRecords,
      debouncedSearch,
      instansiFilter,
      jabatanFilter,
      jenisFormasiFilter,
      jurusanVariant,
      sortBy,
    ],
  );

  const items = useMemo(() => {
    if (statusFilter === "ALL") return baseFilteredItems;
    if (statusFilter === "SAVED") {
      return baseFilteredItems.filter((r) => {
        const st = prefs.statuses[r.id] ?? "explore";
        return st === "target" || st === "shortlist";
      });
    }
    return baseFilteredItems.filter(
      (r) => (prefs.statuses[r.id] ?? "explore") === statusFilter,
    );
  }, [baseFilteredItems, statusFilter, prefs.statuses]);

  const targetCount = useMemo(
    () => allRecords.filter((r) => prefs.statuses[r.id] === "target").length,
    [allRecords, prefs.statuses],
  );

  const shortlistCount = useMemo(
    () => allRecords.filter((r) => prefs.statuses[r.id] === "shortlist").length,
    [allRecords, prefs.statuses],
  );

  const handleSync = async () => {
    setSyncing(true);
    setBanner({
      type: "info",
      text: "Mengambil data terbaru dari api-rekrutmen.bkn.go.id melalui serverless proxy...",
    });
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: FormasiSnapshot;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.snapshot) {
        throw new Error(data.error || "Sinkronisasi ke API BKN gagal.");
      }

      const backend = await saveCachedSnapshot(data.snapshot);
      applySnapshot(data.snapshot, backend);
      setBanner({
        type: "success",
        text: `Sinkronisasi berhasil! Ditemukan ${data.snapshot.totalMatched} formasi CASN Nasional (D-IV RPL / TRPL) dari ${data.snapshot.totalFetched} data BKN (${describeSource(backend)}).`,
      });
      pushToast("success", `${data.snapshot.totalMatched} formasi berhasil disinkronkan.`);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Terjadi kesalahan sinkronisasi.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleClearCache = async () => {
    await clearCachedSnapshot();
    try {
      await loadStaticSnapshot();
      setBanner({
        type: "info",
        text: "Cache browser dibersihkan. Data dikembalikan ke snapshot statis bawaan.",
      });
      pushToast("info", "Cache browser direset ke snapshot statis.");
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memuat snapshot bawaan.",
      });
    }
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setInstansiFilter("ALL");
    setJabatanFilter("ALL");
    setJenisFormasiFilter("ALL");
    setJurusanVariant("ALL");
    setStatusFilter("ALL");
    setSortBy("peluang_desc");
  };

  const handleSelectView = (
    view: WorkspaceView,
    opts?: { resetShortlist?: boolean },
  ) => {
    setPrefs((prev) => ({ ...prev, activeView: view }));
    if (opts?.resetShortlist) {
      setStatusFilter("ALL");
    }
    setMobileNavOpen(false);
  };

  const handleChangeStatus = useCallback(
    (id: string, status: TrackingStatus) => {
      setPrefs((prev) => ({
        ...prev,
        statuses: { ...prev.statuses, [id]: status },
      }));
      pushToast("success", `Status diubah ke ${TRACKING_STATUS_META[status].label}`);
    },
    [pushToast],
  );

  const handleCycleStatus = useCallback(
    (id: string) => {
      const current = prefs.statuses[id] ?? "explore";
      const idx = BOARD_STATUS_ORDER.indexOf(current);
      const next = BOARD_STATUS_ORDER[(idx + 1) % BOARD_STATUS_ORDER.length] ?? "explore";
      handleChangeStatus(id, next);
    },
    [prefs.statuses, handleChangeStatus],
  );

  const handleSaveNote = useCallback((id: string, note: string) => {
    const trimmed = note.trim();
    setPrefs((prev) => {
      const existing = prev.notes[id] ?? "";
      if (existing === trimmed) return prev;
      const nextNotes = { ...prev.notes };
      if (trimmed) {
        nextNotes[id] = trimmed;
      } else {
        delete nextNotes[id];
      }
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const filteredKuota = useMemo(
    () => items.reduce((sum, item) => sum + (item.jumlah || 0), 0),
    [items],
  );

  const activeDropdownFiltersCount =
    (jabatanFilter !== "ALL" ? 1 : 0) +
    (jenisFormasiFilter !== "ALL" ? 1 : 0) +
    (jurusanVariant !== "ALL" ? 1 : 0) +
    (statusFilter !== "ALL" ? 1 : 0) +
    (sortBy !== "peluang_desc" ? 1 : 0);

  const hasActiveFilter =
    search.trim() !== "" ||
    instansiFilter !== "ALL" ||
    activeDropdownFiltersCount > 0;

  const shellClassNames = [
    "workspace-shell",
    prefs.sidebarCollapsed ? "is-sidebar-collapsed" : "",
    mobileNavOpen ? "is-mobile-nav-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClassNames}>
      <Sidebar
        activeView={prefs.activeView}
        instansiFilter={instansiFilter}
        onlyShortlist={statusFilter === "SAVED"}
        stats={stats}
        targetCount={targetCount}
        shortlistCount={shortlistCount}
        collapsed={prefs.sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        theme={theme}
        sourceLabel={syncMeta ? describeSource(syncMeta.source) : "Memuat..."}
        onSelectView={handleSelectView}
        onToggleShortlistFilter={() => {
          const next = statusFilter === "SAVED" ? "ALL" : "SAVED";
          setStatusFilter(next);
          if (prefs.activeView === "overview") {
            setPrefs((prev) => ({ ...prev, activeView: "table" }));
          }
          setMobileNavOpen(false);
        }}
        onSelectInstansi={(instansi) => {
          setInstansiFilter(instansi);
          setMobileNavOpen(false);
        }}
        onToggleCollapse={() =>
          setPrefs((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))
        }
        onCloseMobile={() => setMobileNavOpen(false)}
        onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
      />

      <div className="main-column">
        <Topbar
          activeView={prefs.activeView}
          instansiFilter={instansiFilter}
          onlyShortlist={statusFilter === "SAVED"}
          canResetCache={Boolean(syncMeta && syncMeta.source !== "snapshot")}
          exportCount={items.length}
          syncing={syncing}
          onOpenMobileMenu={() => setMobileNavOpen(true)}
          onOpenCommandPalette={() => setCmdOpen(true)}
          onResetCache={handleClearCache}
          onExportCsv={() => exportCsv(items)}
          onSync={handleSync}
        />

        {/* Page Header aligned with --gutter */}
        <section className="page-header">
          <div className="page-header-top">
            <div className="page-header-titles">
              <h1 className="page-title">
                Formasi CASN Nasional — D-IV Rekayasa Perangkat Lunak
              </h1>
              <p className="page-subtitle">
                Mencakup kualifikasi <strong>D-IV Rekayasa Perangkat Lunak</strong> maupun{" "}
                <strong>D-IV Teknologi Rekayasa Perangkat Lunak</strong>, diurutkan berdasarkan
                rasio peluang (<strong>kuota ÷ jumlah jurusan</strong>).
              </p>
              <div className="page-meta-row">
                <span className="badge badge-neutral">Event: Seleksi CASN Nasional</span>
                <span className="badge badge-success">D-IV RPL: {stats.div_rpl_count}</span>
                <span className="badge badge-info">D-IV TRPL: {stats.div_trpl_count}</span>
                <span className="sync-meta-text">
                  {syncMeta
                    ? `Diperbarui ${formatDateTime(syncMeta.syncedAt)} (${syncMeta.totalMatched}/${syncMeta.totalFetched} data)`
                    : "Memuat metadata sinkronisasi..."}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* View Tabs Bar aligned with --gutter */}
        <div className="view-tabs-bar">
          <nav className="view-tabs" aria-label="Tampilan workspace">
            <button
              type="button"
              className={`view-tab ${prefs.activeView === "overview" ? "is-active" : ""}`}
              onClick={() => handleSelectView("overview")}
            >
              <Icon name="home" size={14} />
              <span>Ringkasan</span>
            </button>
            <button
              type="button"
              className={`view-tab ${prefs.activeView === "table" ? "is-active" : ""}`}
              onClick={() => handleSelectView("table")}
            >
              <Icon name="table" size={14} />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              className={`view-tab ${prefs.activeView === "list" ? "is-active" : ""}`}
              onClick={() => handleSelectView("list")}
            >
              <Icon name="list" size={14} />
              <span>Daftar</span>
            </button>
            <button
              type="button"
              className={`view-tab ${prefs.activeView === "board" ? "is-active" : ""}`}
              onClick={() => handleSelectView("board")}
            >
              <Icon name="kanban" size={14} />
              <span>Papan</span>
            </button>
          </nav>

          <div className="view-tabs-summary">
            Menampilkan <strong>{items.length}</strong> formasi ({filteredKuota} kuota)
          </div>
        </div>

        {/* Main Viewport aligned with --gutter */}
        <main className="main-viewport">
          {banner && (
            <div className={`banner banner-${banner.type}`} role="status">
              <div className="banner-content">
                <Icon
                  name={
                    banner.type === "success"
                      ? "check-circle-2"
                      : banner.type === "error"
                        ? "alert-circle"
                        : "info"
                  }
                  size={16}
                />
                <span>{banner.text}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                aria-label="Tutup notifikasi"
                onClick={() => setBanner(null)}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
          )}

          {/* KPI Summary Cards */}
          <section className="kpi-grid" aria-label="Ringkasan formasi">
            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Total Formasi</span>
                <span className="kpi-icon">
                  <Icon name="briefcase" size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.total_formasi}</div>
              <div className="kpi-sub">
                {stats.total_jabatan} jabatan di {stats.total_instansi} instansi
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Total Kebutuhan Kuota</span>
                <span className="kpi-icon">
                  <Icon name="graduation-cap" size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.total_kuota}</div>
              <div className="kpi-sub">
                {stats.by_jenis_formasi
                  .map((j) => `${j.jenis_formasi}: ${j.kuota}`)
                  .join(" · ") || "-"}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Instansi Tersedia</span>
                <span className="kpi-icon">
                  <Icon name="building-2" size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.total_instansi}</div>
              <div className="kpi-sub">
                {targetCount} target utama · {shortlistCount} dipertimbangkan
              </div>
            </div>

            <div className="kpi-card kpi-card-highlight">
              <div className="kpi-head">
                <span className="kpi-label">Peluang Tertinggi</span>
                <span className="kpi-icon">
                  <Icon name="sparkles" size={15} />
                </span>
              </div>
              <div className="kpi-value">
                {stats.best_peluang ? formatRatio(stats.best_peluang.peluang_ratio) : "-"}
              </div>
              <div className="kpi-sub">
                {stats.best_peluang
                  ? `${stats.best_peluang.jumlah} kuota ÷ ${stats.best_peluang.jumlah_jurusan} jurusan (${stats.best_peluang.instansi})`
                  : "Menunggu data"}
              </div>
            </div>
          </section>

          {/* Filter Strip & Toolbar on Data Views */}
          {prefs.activeView !== "overview" && (
            <>
              {stats.by_instansi.length > 0 && (
                <section className="agency-strip" aria-label="Filter cepat instansi">
                  <button
                    type="button"
                    className={`agency-chip ${instansiFilter === "ALL" ? "is-active" : ""}`}
                    onClick={() => setInstansiFilter("ALL")}
                  >
                    <span>Semua Instansi</span>
                    <span className="agency-chip-count">{stats.total_formasi}</span>
                  </button>
                  {stats.by_instansi.map((row) => {
                    const av = getInstansiAvatar(row.instansi);
                    return (
                      <button
                        key={row.instansi}
                        type="button"
                        className={`agency-chip ${instansiFilter === row.instansi ? "is-active" : ""}`}
                        onClick={() =>
                          setInstansiFilter((prev) =>
                            prev === row.instansi ? "ALL" : row.instansi,
                          )
                        }
                      >
                        <span
                          className="instansi-dot"
                          style={{ backgroundColor: av.dotColor }}
                        />
                        <span>{row.instansi}</span>
                        <span className="agency-chip-count">
                          {row.count} · {row.kuota} kuota
                        </span>
                      </button>
                    );
                  })}
                </section>
              )}

              <section
                className={`filter-toolbar ${mobileFiltersOpen ? "is-filters-open" : ""}`}
                aria-label="Filter dan pencarian"
              >
                <div className="filter-search-row">
                  <div className="field">
                    <label htmlFor="search-input">Cari Lokasi, Instansi, atau Jabatan</label>
                    <div className="input-wrap">
                      <span className="input-icon">
                        <Icon name="search" size={14} />
                      </span>
                      <input
                        id="search-input"
                        className="input input-with-icon"
                        type="search"
                        placeholder="Contoh: Badan Gizi, Kelautan, Polda..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-secondary mobile-filter-toggle ${
                      mobileFiltersOpen || activeDropdownFiltersCount > 0 ? "is-active" : ""
                    }`}
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    aria-expanded={mobileFiltersOpen}
                    aria-label="Tampilkan atau sembunyikan filter lanjutan"
                  >
                    <Icon name="sliders-horizontal" size={14} />
                    <span>
                      Filter{activeDropdownFiltersCount > 0 ? ` (${activeDropdownFiltersCount})` : ""}
                    </span>
                  </button>
                </div>

                <div className="filter-controls-group">
                  <div className="field">
                    <label htmlFor="variant-select">Varian D-IV</label>
                    <div className="custom-select">
                      <select
                        id="variant-select"
                        value={jurusanVariant}
                        onChange={(e) =>
                          setJurusanVariant(
                            e.target.value as "ALL" | "DIV_RPL" | "DIV_TRPL",
                          )
                        }
                      >
                        <option value="ALL">Semua ({stats.total_formasi})</option>
                        <option value="DIV_RPL">
                          D-IV RPL ({stats.div_rpl_count})
                        </option>
                        <option value="DIV_TRPL">
                          D-IV TRPL ({stats.div_trpl_count})
                        </option>
                      </select>
                      <span className="custom-select-caret">
                        <Icon name="chevron-down" size={13} />
                      </span>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="jabatan-select">Jabatan</label>
                    <div className="custom-select">
                      <select
                        id="jabatan-select"
                        value={jabatanFilter}
                        onChange={(e) => setJabatanFilter(e.target.value)}
                      >
                        <option value="ALL">Semua ({stats.total_jabatan})</option>
                        {stats.by_jabatan.map((row) => (
                          <option key={row.nama_jabatan} value={row.nama_jabatan}>
                            {row.nama_jabatan} ({row.kuota})
                          </option>
                        ))}
                      </select>
                      <span className="custom-select-caret">
                        <Icon name="chevron-down" size={13} />
                      </span>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="jenis-select">Jenis Formasi</label>
                    <div className="custom-select">
                      <select
                        id="jenis-select"
                        value={jenisFormasiFilter}
                        onChange={(e) => setJenisFormasiFilter(e.target.value)}
                      >
                        <option value="ALL">Semua Jenis</option>
                        {stats.by_jenis_formasi.map((row) => (
                          <option key={row.jenis_formasi} value={row.jenis_formasi}>
                            {row.jenis_formasi} ({row.kuota})
                          </option>
                        ))}
                      </select>
                      <span className="custom-select-caret">
                        <Icon name="chevron-down" size={13} />
                      </span>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="status-select">Status Pilihan</label>
                    <div className="custom-select">
                      <select
                        id="status-select"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as "ALL" | "SAVED" | TrackingStatus,
                          )
                        }
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="SAVED">Target &amp; Shortlist</option>
                        <option value="target">Target Utama</option>
                        <option value="shortlist">Dipertimbangkan</option>
                        <option value="explore">Belum Ditinjau</option>
                        <option value="skip">Dilewati</option>
                      </select>
                      <span className="custom-select-caret">
                        <Icon name="chevron-down" size={13} />
                      </span>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="sort-select">Urutkan</label>
                    <div className="custom-select">
                      <select
                        id="sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as FormasiSort)}
                      >
                        <option value="peluang_desc">Peluang Tertinggi</option>
                        <option value="jurusan_asc">Jurusan Paling Sedikit</option>
                        <option value="kuota_desc">Kuota Terbanyak</option>
                        <option value="gaji_desc">Penghasilan Tertinggi</option>
                        <option value="instansi">Instansi (A–Z)</option>
                        <option value="lokasi">Lokasi (A–Z)</option>
                        <option value="peluang_asc">Peluang Terendah</option>
                      </select>
                      <span className="custom-select-caret">
                        <Icon name="chevron-down" size={13} />
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-reset-filters"
                    onClick={resetFilters}
                    disabled={!hasActiveFilter}
                  >
                    Reset
                  </button>
                </div>
              </section>
            </>
          )}

          {/* Active Viewport */}
          {loading ? (
            <div className="panel-card">
              <div className="skeleton-list">
                <div className="skeleton-line" style={{ width: "45%" }} />
                <div className="skeleton-line" style={{ width: "85%" }} />
                <div className="skeleton-line" style={{ width: "70%" }} />
                <div className="skeleton-line" style={{ width: "90%" }} />
              </div>
            </div>
          ) : prefs.activeView === "overview" ? (
            <OverviewView
              records={allRecords}
              stats={stats}
              statuses={prefs.statuses}
              onSelectRecord={setSelected}
              onSelectInstansi={(instansi) => {
                setInstansiFilter(instansi);
                handleSelectView("table");
              }}
              onOpenTableView={() => handleSelectView("table")}
              onOpenBoardView={() => handleSelectView("board")}
            />
          ) : items.length === 0 ? (
            <div className="panel-card">
              <div className="empty-state">
                <span className="empty-state-icon">
                  <Icon name="search" size={18} />
                </span>
                <h3>
                  {allRecords.length === 0
                    ? "Belum ada data formasi"
                    : "Tidak ada formasi yang cocok"}
                </h3>
                <p>
                  {allRecords.length === 0
                    ? "Klik tombol Sinkronkan BKN di atas untuk mengunduh dan menyaring data formasi terbaru."
                    : "Coba ubah kata kunci pencarian atau reset filter yang aktif."}
                </p>
                {allRecords.length === 0 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSync}
                    disabled={syncing}
                  >
                    <Icon name="refresh-cw" size={14} />
                    <span>{syncing ? "Menyinkronkan…" : "Sinkronkan Data BKN"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={resetFilters}
                  >
                    Reset Semua Filter
                  </button>
                )}
              </div>
            </div>
          ) : prefs.activeView === "table" ? (
            <TableView
              items={items}
              selectedId={selected?.id ?? null}
              statuses={prefs.statuses}
              onSelect={setSelected}
              onCycleStatus={handleCycleStatus}
            />
          ) : prefs.activeView === "list" ? (
            <ListView
              items={items}
              selectedId={selected?.id ?? null}
              groupBy={prefs.listGroupBy}
              statuses={prefs.statuses}
              onChangeGroupBy={(listGroupBy: ListGroupBy) =>
                setPrefs((prev) => ({ ...prev, listGroupBy }))
              }
              onSelect={setSelected}
              onCycleStatus={handleCycleStatus}
            />
          ) : (
            <BoardView
              items={items}
              selectedId={selected?.id ?? null}
              statuses={prefs.statuses}
              onSelect={setSelected}
              onChangeStatus={handleChangeStatus}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi cepat mobile">
        <button
          type="button"
          className={`mobile-nav-item ${prefs.activeView === "overview" ? "is-active" : ""}`}
          onClick={() => handleSelectView("overview")}
        >
          <Icon name="home" size={16} />
          <span>Ringkasan</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${prefs.activeView === "table" ? "is-active" : ""}`}
          onClick={() => handleSelectView("table")}
        >
          <Icon name="table" size={16} />
          <span>Tabel</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${prefs.activeView === "list" ? "is-active" : ""}`}
          onClick={() => handleSelectView("list")}
        >
          <Icon name="list" size={16} />
          <span>Daftar</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${prefs.activeView === "board" ? "is-active" : ""}`}
          onClick={() => handleSelectView("board")}
        >
          <Icon name="kanban" size={16} />
          <span>Papan</span>
        </button>
        <button
          type="button"
          className="mobile-nav-item"
          onClick={() => setMobileNavOpen(true)}
        >
          <Icon name="sliders-horizontal" size={16} />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Detail Drawer */}
      <DetailDrawer
        record={selected}
        status={selected ? (prefs.statuses[selected.id] ?? "explore") : "explore"}
        note={selected ? (prefs.notes[selected.id] ?? "") : ""}
        onClose={() => setSelected(null)}
        onChangeStatus={handleChangeStatus}
        onSaveNote={handleSaveNote}
      />

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        open={cmdOpen}
        records={allRecords}
        stats={stats}
        theme={theme}
        onClose={() => setCmdOpen(false)}
        onSelectRecord={setSelected}
        onSelectView={(v) => handleSelectView(v)}
        onSelectInstansi={(inst) => setInstansiFilter(inst)}
        onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
        onSync={handleSync}
        onExportCsv={() => exportCsv(items)}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.type}`}>
              <div className="toast-left">
                <Icon
                  name={
                    t.type === "success"
                      ? "check-circle-2"
                      : t.type === "error"
                        ? "alert-circle"
                        : "info"
                  }
                  size={15}
                />
                <span>{t.text}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
