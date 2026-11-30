import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeFormasiStats,
  filterAndSortFormasi,
  hydrateSnapshot,
} from "./lib/formasi";
import {
  clearCachedSnapshot,
  loadCachedSnapshot,
  saveCachedSnapshot,
  type StorageBackend,
} from "./lib/storage";
import type { FormasiRecord, FormasiSnapshot, FormasiSort } from "./types";

function formatRupiah(amount: number | null): string {
  if (amount == null) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return "0";
  if (ratio >= 0.1) return ratio.toFixed(3).replace(".", ",");
  return ratio.toFixed(4).replace(".", ",");
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Belum pernah sinkronisasi";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<\/?[^>]+(>|$)/g, "").trim();
}

function splitLokasi(lokasi: string): { main: string; trail: string } {
  const parts = lokasi
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return { main: lokasi, trail: "" };
  }
  return {
    main: parts[parts.length - 1] ?? lokasi,
    trail: parts.slice(0, -1).join(" › "),
  };
}

function splitPendidikan(pendidikan: string): string[] {
  const seen = new Set<string>();
  for (const item of pendidikan.split("|")) {
    const cleaned = item.trim();
    if (cleaned) seen.add(cleaned);
  }
  return [...seen];
}

function isTargetJurusan(jurusan: string): boolean {
  const lower = jurusan.toLowerCase();
  return /\bd-?iv\b/.test(lower) && lower.includes("rekayasa perangkat lunak");
}

function getPeluangTierClass(ratio: number): string {
  if (ratio >= 0.25) return "peluang-high";
  if (ratio >= 0.05) return "peluang-mid";
  return "peluang-low";
}

function exportCsv(items: FormasiRecord[]): void {
  const headers = [
    "Event",
    "Jenis Pengadaan",
    "Instansi",
    "Jabatan",
    "Kode Jabatan",
    "Jenis Formasi",
    "Lokasi Formasi",
    "Kuota",
    "Jumlah Jurusan",
    "Kuota Per Jurusan",
    "D-IV RPL",
    "D-IV TRPL",
    "Usia Min",
    "Usia Max",
    "Penghasilan Min",
    "Penghasilan Max",
    "Pendidikan",
  ];
  const escapeCsv = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };
  const lines = [
    headers.map(escapeCsv).join(","),
    ...items.map((r) =>
      [
        r.nama_event,
        r.jenis_pengadaan,
        r.instansi,
        r.nama_jabatan,
        r.jabatan_kode,
        r.jenis_formasi,
        r.lokasi_formasi,
        r.jumlah,
        r.jumlah_jurusan,
        r.peluang_ratio.toFixed(4),
        r.has_div_rpl ? "Ya" : "Tidak",
        r.has_div_trpl ? "Ya" : "Tidak",
        r.usia_min,
        r.usia_max,
        r.penghasilan_min,
        r.penghasilan_max,
        r.nama_pendidikan,
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `formasi-casn-nasional-div-rpl-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

type DataSourceKind = "snapshot" | StorageBackend;

function describeSource(source: DataSourceKind): string {
  switch (source) {
    case "indexeddb":
      return "Cache Browser (IndexedDB)";
    case "localstorage":
      return "Cache Browser (localStorage)";
    case "snapshot":
      return "Snapshot Statis (/data/formasi.json)";
  }
}

export function App() {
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
  const [sortBy, setSortBy] = useState<FormasiSort>("peluang_desc");
  const [selected, setSelected] = useState<FormasiRecord | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 180);
    return () => clearTimeout(timer);
  }, [search]);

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
                : "Gagal memuat data awal. Coba klik Sinkronkan Data BKN.",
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

  const items = useMemo(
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
        text: `Sinkronisasi berhasil! Ditemukan ${data.snapshot.totalMatched} formasi CASN Nasional (D-IV RPL / TRPL) dari ${data.snapshot.totalFetched} data BKN dan disimpan ke ${describeSource(backend)}.`,
      });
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
    setSortBy("peluang_desc");
  };

  const filteredKuota = useMemo(
    () => items.reduce((sum, item) => sum + (item.jumlah || 0), 0),
    [items],
  );

  const hasActiveFilter =
    search.trim() !== "" ||
    instansiFilter !== "ALL" ||
    jabatanFilter !== "ALL" ||
    jenisFormasiFilter !== "ALL" ||
    jurusanVariant !== "ALL" ||
    sortBy !== "peluang_desc";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-title-group">
          <h1>Formasi CASN Nasional — D-IV Rekayasa Perangkat Lunak</h1>
          <p className="topbar-subtitle">
            Mencakup kualifikasi <strong>D-IV Rekayasa Perangkat Lunak</strong> maupun{" "}
            <strong>D-IV Teknologi Rekayasa Perangkat Lunak</strong> pada Seleksi CASN Nasional,
            diurutkan berdasarkan peluang tertinggi (<strong>kuota ÷ jumlah jurusan</strong>).
          </p>
          <div className="scope-badges">
            <span className="scope-pill">Event: Seleksi CASN Nasional</span>
            <span className="scope-pill">
              D-IV RPL: {stats.div_rpl_count} · D-IV TRPL: {stats.div_trpl_count}
            </span>
            <span className="scope-pill">
              Sumber: {syncMeta ? describeSource(syncMeta.source) : "Memuat..."}
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="action-row">
            {syncMeta && syncMeta.source !== "snapshot" && (
              <button
                type="button"
                className="btn btn-outline-light"
                onClick={handleClearCache}
                disabled={syncing}
                title="Hapus cache browser dan kembali ke snapshot statis"
              >
                Reset Cache
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => exportCsv(items)}
              disabled={items.length === 0}
            >
              Ekspor CSV ({items.length})
            </button>
            <button
              type="button"
              className="btn btn-sync"
              onClick={handleSync}
              disabled={syncing}
            >
              {syncing ? "Menyinkronkan..." : "Sinkronkan Data BKN"}
            </button>
          </div>
          <div className="sync-meta">
            {syncMeta ? (
              <>
                Data per: <strong>{formatDateTime(syncMeta.syncedAt)}</strong> (
                {syncMeta.totalMatched} cocok dari {syncMeta.totalFetched} data)
              </>
            ) : (
              "Memuat metadata sinkronisasi..."
            )}
          </div>
        </div>
      </header>

      {banner && (
        <div className={`banner banner-${banner.type}`} role="status">
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            aria-label="Tutup notifikasi"
            onClick={() => setBanner(null)}
          >
            ×
          </button>
        </div>
      )}

      <section className="kpi-grid" aria-label="Ringkasan formasi">
        <div className="kpi-card">
          <div className="kpi-label">Total Formasi</div>
          <div className="kpi-value">{stats.total_formasi}</div>
          <div className="kpi-sub">
            {stats.total_jabatan} jabatan di {stats.total_instansi} instansi
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Kebutuhan Kuota</div>
          <div className="kpi-value">{stats.total_kuota}</div>
          <div className="kpi-sub">
            {stats.by_jenis_formasi.map((j) => `${j.jenis_formasi}: ${j.kuota}`).join(" · ") ||
              "-"}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Instansi Tersedia</div>
          <div className="kpi-value">{stats.total_instansi}</div>
          <div className="kpi-sub">Klik chip instansi di bawah untuk filter cepat</div>
        </div>
        <div className="kpi-card kpi-card-highlight">
          <div className="kpi-label">Peluang Tertinggi (Kuota / Jurusan)</div>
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

      {stats.by_instansi.length > 0 && (
        <section className="agency-strip" aria-label="Filter cepat instansi">
          <button
            type="button"
            className={`agency-chip ${instansiFilter === "ALL" ? "active" : ""}`}
            onClick={() => setInstansiFilter("ALL")}
          >
            <span>Semua Instansi</span>
            <span className="agency-chip-count">
              {stats.total_formasi} formasi · {stats.total_kuota} kuota
            </span>
          </button>
          {stats.by_instansi.map((row) => (
            <button
              key={row.instansi}
              type="button"
              className={`agency-chip ${instansiFilter === row.instansi ? "active" : ""}`}
              onClick={() =>
                setInstansiFilter((prev) => (prev === row.instansi ? "ALL" : row.instansi))
              }
            >
              <span>{row.instansi}</span>
              <span className="agency-chip-count">
                {row.count} · {row.kuota} kuota
              </span>
            </button>
          ))}
        </section>
      )}

      <section className="toolbar" aria-label="Filter dan pencarian">
        <div className="field">
          <label htmlFor="search-input">Cari Lokasi, Instansi, atau Jabatan</label>
          <input
            id="search-input"
            className="input"
            type="search"
            placeholder="Contoh: Badan Gizi, Kelautan, Polda, Pranata..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="variant-select">Varian Jurusan D-IV</label>
          <select
            id="variant-select"
            className="select"
            value={jurusanVariant}
            onChange={(e) =>
              setJurusanVariant(e.target.value as "ALL" | "DIV_RPL" | "DIV_TRPL")
            }
          >
            <option value="ALL">Semua D-IV RPL &amp; TRPL ({stats.total_formasi})</option>
            <option value="DIV_RPL">
              D-IV Rekayasa Perangkat Lunak ({stats.div_rpl_count})
            </option>
            <option value="DIV_TRPL">
              D-IV Teknologi Rekayasa Perangkat Lunak ({stats.div_trpl_count})
            </option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="instansi-select">Instansi</label>
          <select
            id="instansi-select"
            className="select"
            value={instansiFilter}
            onChange={(e) => setInstansiFilter(e.target.value)}
          >
            <option value="ALL">Semua Instansi ({stats.total_instansi})</option>
            {stats.by_instansi.map((row) => (
              <option key={row.instansi} value={row.instansi}>
                {row.instansi} ({row.count} / {row.kuota} kuota)
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="jabatan-select">Jabatan</label>
          <select
            id="jabatan-select"
            className="select"
            value={jabatanFilter}
            onChange={(e) => setJabatanFilter(e.target.value)}
          >
            <option value="ALL">Semua Jabatan ({stats.total_jabatan})</option>
            {stats.by_jabatan.map((row) => (
              <option key={row.nama_jabatan} value={row.nama_jabatan}>
                {row.nama_jabatan} ({row.kuota} kuota)
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="jenis-select">Jenis Formasi</label>
          <select
            id="jenis-select"
            className="select"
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
        </div>

        <div className="field">
          <label htmlFor="sort-select">Urutkan</label>
          <select
            id="sort-select"
            className="select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as FormasiSort)}
          >
            <option value="peluang_desc">Peluang Tertinggi (Kuota / Jurusan)</option>
            <option value="jurusan_asc">Jurusan Pesaing Paling Sedikit</option>
            <option value="kuota_desc">Kuota Terbanyak</option>
            <option value="gaji_desc">Penghasilan Tertinggi</option>
            <option value="instansi">Instansi (A–Z)</option>
            <option value="lokasi">Lokasi Penempatan (A–Z)</option>
            <option value="peluang_asc">Peluang Terendah</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={resetFilters}
          disabled={!hasActiveFilter}
        >
          Reset
        </button>
      </section>

      <main className="table-card">
        <div className="table-header-bar">
          <div className="table-count">
            Menampilkan {items.length} formasi ({filteredKuota} kuota)
          </div>
          <div className="age-text">
            Rasio peluang = jumlah kuota ÷ jumlah jurusan diterima (semakin besar semakin berpeluang)
          </div>
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Memuat data formasi...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <h3>
              {allRecords.length === 0
                ? "Belum ada data formasi"
                : "Tidak ada formasi yang cocok"}
            </h3>
            <p>
              {allRecords.length === 0
                ? "Klik tombol Sinkronkan Data BKN di kanan atas untuk mengunduh dan menyaring data formasi terbaru."
                : "Coba ubah kata kunci pencarian atau reset filter yang aktif."}
            </p>
            {allRecords.length === 0 ? (
              <button
                type="button"
                className="btn btn-sync"
                onClick={handleSync}
                disabled={syncing}
              >
                {syncing ? "Menyinkronkan..." : "Sinkronkan Data BKN Sekarang"}
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                Reset Semua Filter
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Jabatan &amp; Instansi</th>
                  <th>Lokasi Penempatan</th>
                  <th>Jenis Formasi</th>
                  <th>Kuota / Jurusan (Peluang)</th>
                  <th>Penghasilan / Usia</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const loc = splitLokasi(item.lokasi_formasi);
                  const isSelected = selected?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={isSelected ? "row-selected" : undefined}
                      onClick={() => setSelected(item)}
                    >
                      <td>
                        <div className="cell-jabatan">{item.nama_jabatan}</div>
                        <div className="cell-instansi">
                          <span>{item.instansi}</span>
                          {item.has_div_rpl && (
                            <span className="badge badge-green">D-IV RPL</span>
                          )}
                          {item.has_div_trpl && (
                            <span className="badge badge-blue">D-IV TRPL</span>
                          )}
                          {item.jabatan_kode && (
                            <span className="badge badge-gray mono">{item.jabatan_kode}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="lokasi-chain">
                          <span className="lokasi-main">{loc.main}</span>
                          {loc.trail && <span className="lokasi-sub">{loc.trail}</span>}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            item.jenis_formasi === "UMUM" ? "badge-green" : "badge-amber"
                          }`}
                        >
                          {item.jenis_formasi}
                        </span>
                      </td>
                      <td>
                        <div className="peluang-cell">
                          <span
                            className={`peluang-pill mono ${getPeluangTierClass(item.peluang_ratio)}`}
                          >
                            {formatRatio(item.peluang_ratio)}
                          </span>
                          <span className="peluang-breakdown">
                            <strong>{item.jumlah} kuota</strong> ÷ {item.jumlah_jurusan} jurusan
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="salary-text">
                          {formatRupiah(item.penghasilan_min)} –{" "}
                          {formatRupiah(item.penghasilan_max)}
                        </div>
                        <div className="age-text">
                          Usia {item.usia_min ?? "-"}–{item.usia_max ?? "-"} th ·{" "}
                          {item.persyaratan.length} syarat
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {selected && (
        <div
          className="drawer-backdrop"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detail formasi"
        >
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <h2>{selected.nama_jabatan}</h2>
                <div className="cell-instansi">
                  <span>{selected.instansi}</span>
                  <span className="badge badge-blue">{selected.nama_event}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelected(null)}
              >
                Tutup
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid-3">
                <div className="detail-box">
                  <div className="detail-box-label">Kuota Kebutuhan</div>
                  <div className="detail-box-value">
                    {selected.jumlah} ({selected.jenis_formasi})
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Jumlah Jurusan</div>
                  <div className="detail-box-value">{selected.jumlah_jurusan} Jurusan</div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Kuota / Jurusan</div>
                  <div className="detail-box-value mono">
                    {formatRatio(selected.peluang_ratio)}
                  </div>
                </div>
              </div>

              <div className="detail-grid">
                <div className="detail-box">
                  <div className="detail-box-label">Rentang Penghasilan</div>
                  <div className="detail-box-value">
                    {formatRupiah(selected.penghasilan_min)} –{" "}
                    {formatRupiah(selected.penghasilan_max)}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Rentang Usia</div>
                  <div className="detail-box-value">
                    {selected.usia_min ?? "-"} – {selected.usia_max ?? "-"} Tahun
                  </div>
                </div>
              </div>

              <div>
                <h3 className="section-title">Unit / Lokasi Penempatan</h3>
                <div className="jobdesc-box">{selected.lokasi_formasi}</div>
              </div>

              {selected.jobdesc && (
                <div>
                  <h3 className="section-title">Uraian Tugas (Jobdesc)</h3>
                  <div className="jobdesc-box">{selected.jobdesc}</div>
                </div>
              )}

              <div>
                <h3 className="section-title">
                  Kualifikasi Pendidikan ({splitPendidikan(selected.nama_pendidikan).length})
                </h3>
                <div className="edu-tags">
                  {splitPendidikan(selected.nama_pendidikan).map((edu) => (
                    <span
                      key={edu}
                      className={`edu-tag ${isTargetJurusan(edu) ? "edu-tag-match" : ""}`}
                    >
                      {edu}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="section-title">
                  Persyaratan Khusus &amp; Dokumen ({selected.persyaratan.length})
                </h3>
                {selected.persyaratan.length === 0 ? (
                  <div className="jobdesc-box">Tidak ada persyaratan tambahan tercatat.</div>
                ) : (
                  <ul className="req-list">
                    {selected.persyaratan.map((req) => (
                      <li key={req.id} className="req-item">
                        <div className="req-item-head">
                          <span
                            className={`badge ${req.mandatory === 1 ? "badge-amber" : "badge-gray"}`}
                          >
                            {req.mandatory === 1 ? "Wajib" : "Opsional"}
                          </span>
                        </div>
                        <div className="req-text">{stripHtmlTags(req.nama)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="age-text mono">
                ID Formasi: {selected.id} · Sinkronisasi: {formatDateTime(selected.synced_at)}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
