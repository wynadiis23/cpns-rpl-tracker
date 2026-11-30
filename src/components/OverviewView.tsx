import {
  formatRatio,
  formatRupiah,
  getInstansiAvatar,
  getPeluangTierClass,
  splitLokasi,
} from "../lib/format";
import { TRACKING_STATUS_META, type TrackingStatus } from "../lib/preferences";
import type { FormasiRecord, FormasiStats } from "../types";
import { Icon } from "./Icon";

interface OverviewViewProps {
  records: FormasiRecord[];
  stats: FormasiStats;
  statuses: Record<string, TrackingStatus>;
  onSelectRecord: (record: FormasiRecord) => void;
  onSelectInstansi: (instansi: string) => void;
  onOpenTableView: () => void;
  onOpenBoardView: () => void;
}

export function OverviewView({
  records,
  stats,
  statuses,
  onSelectRecord,
  onSelectInstansi,
  onOpenTableView,
  onOpenBoardView,
}: OverviewViewProps) {
  const topOpportunities = [...records]
    .sort((a, b) => b.peluang_ratio - a.peluang_ratio || b.jumlah - a.jumlah)
    .slice(0, 6);

  const maxInstansiKuota = Math.max(
    1,
    ...stats.by_instansi.map((row) => row.kuota),
  );

  const trackedRecords = records.filter((r) => {
    const st = statuses[r.id] ?? "explore";
    return st === "target" || st === "shortlist";
  });

  const targetCount = records.filter((r) => statuses[r.id] === "target").length;
  const shortlistCount = records.filter((r) => statuses[r.id] === "shortlist").length;

  return (
    <div className="overview-grid">
      <div className="overview-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="sec-title">Peluang Tertinggi</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenTableView}>
              Lihat semua di Tabel
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
          {topOpportunities.length === 0 ? (
            <div className="empty-state">
              <p>Belum ada data formasi untuk ditampilkan.</p>
            </div>
          ) : (
            <div className="top-list">
              {topOpportunities.map((item) => {
                const av = getInstansiAvatar(item.instansi);
                const loc = splitLokasi(item.lokasi_formasi);
                const status = statuses[item.id] ?? "explore";
                return (
                  <div
                    key={item.id}
                    className="top-list-row"
                    onClick={() => onSelectRecord(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectRecord(item);
                      }
                    }}
                  >
                    <div className="top-list-main">
                      <span className={`avatar avatar-tone-${av.toneIndex}`}>
                        {av.initials}
                      </span>
                      <div className="top-list-info">
                        <div className="top-list-title">{item.nama_jabatan}</div>
                        <div className="top-list-sub">
                          {item.instansi} · {loc.main} · {formatRupiah(item.penghasilan_max)}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                      {status !== "explore" && (
                        <span className={`badge ${TRACKING_STATUS_META[status].badgeClass}`}>
                          {TRACKING_STATUS_META[status].shortLabel}
                        </span>
                      )}
                      <span className={`peluang-pill mono ${getPeluangTierClass(item.peluang_ratio)}`}>
                        {formatRatio(item.peluang_ratio)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <h2 className="sec-title">Pilihan &amp; Prioritas Saya</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenBoardView}>
              Kelola di Papan
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
          <div className="widget-body">
            <div className="breakdown-grid">
              <div className="breakdown-tile">
                <span className="breakdown-tile-label">Target Utama</span>
                <span className="breakdown-tile-val">{targetCount}</span>
              </div>
              <div className="breakdown-tile">
                <span className="breakdown-tile-label">Dipertimbangkan</span>
                <span className="breakdown-tile-val">{shortlistCount}</span>
              </div>
            </div>

            {trackedRecords.length === 0 ? (
              <p className="age-text">
                Tandai formasi sebagai Target Utama atau Shortlist dari Tabel, Daftar, Detail Drawer,
                atau seret kartu di Papan Kanban.
              </p>
            ) : (
              <div className="top-list" style={{ margin: "0 calc(var(--sp-4) * -1) calc(var(--sp-4) * -1)" }}>
                {trackedRecords.slice(0, 4).map((item) => {
                  const st = statuses[item.id] ?? "explore";
                  const loc = splitLokasi(item.lokasi_formasi);
                  return (
                    <div
                      key={item.id}
                      className="top-list-row"
                      onClick={() => onSelectRecord(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectRecord(item);
                        }
                      }}
                    >
                      <div className="top-list-info">
                        <div className="top-list-title">{item.nama_jabatan}</div>
                        <div className="top-list-sub">
                          {item.instansi} · {loc.main}
                        </div>
                      </div>
                      <span className={`badge ${TRACKING_STATUS_META[st].badgeClass}`}>
                        {TRACKING_STATUS_META[st].shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="overview-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="sec-title">Progres Kuota per Instansi</h2>
            <span className="panel-header-meta">
              {stats.total_instansi} instansi · {stats.total_kuota} kuota
            </span>
          </div>
          <div className="widget-body">
            <div className="instansi-progress-list">
              {stats.by_instansi.slice(0, 8).map((row) => {
                const av = getInstansiAvatar(row.instansi);
                const pct = Math.round((row.kuota / maxInstansiKuota) * 100);
                return (
                  <div
                    key={row.instansi}
                    className="instansi-progress-row"
                    onClick={() => onSelectInstansi(row.instansi)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectInstansi(row.instansi);
                      }
                    }}
                  >
                    <div className="instansi-progress-top">
                      <div className="instansi-progress-left">
                        <span className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}>
                          {av.initials}
                        </span>
                        <span className="instansi-progress-name">{row.instansi}</span>
                      </div>
                      <span className="instansi-progress-stats">
                        {row.kuota} kuota · {row.count} formasi
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <h2 className="sec-title">Komposisi Kualifikasi &amp; Jenis</h2>
          </div>
          <div className="widget-body">
            <div className="breakdown-grid">
              <div className="breakdown-tile">
                <span className="breakdown-tile-label">D-IV RPL</span>
                <span className="breakdown-tile-val">{stats.div_rpl_count} formasi</span>
              </div>
              <div className="breakdown-tile">
                <span className="breakdown-tile-label">D-IV TRPL</span>
                <span className="breakdown-tile-val">{stats.div_trpl_count} formasi</span>
              </div>
            </div>

            <div className="instansi-progress-list">
              {stats.by_jenis_formasi.map((jf) => {
                const pct = stats.total_kuota > 0
                  ? Math.round((jf.kuota / stats.total_kuota) * 100)
                  : 0;
                return (
                  <div key={jf.jenis_formasi} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div className="instansi-progress-top">
                      <span className="instansi-progress-name">{jf.jenis_formasi}</span>
                      <span className="instansi-progress-stats">
                        {jf.kuota} kuota ({pct}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${jf.jenis_formasi === "UMUM" ? "progress-fill-success" : "progress-fill-warning"}`}
                        style={{ width: `${Math.max(3, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
