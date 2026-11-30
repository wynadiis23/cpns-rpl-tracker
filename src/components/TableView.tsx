import { useState } from "react";
import {
  formatRatio,
  formatRupiah,
  getInstansiAvatar,
  getPeluangTierClass,
  splitLokasi,
} from "../lib/format";
import { TRACKING_STATUS_META, type TrackingStatus } from "../lib/preferences";
import type { FormasiRecord } from "../types";
import { Icon } from "./Icon";

interface TableViewProps {
  items: FormasiRecord[];
  selectedId: string | null;
  statuses: Record<string, TrackingStatus>;
  onSelect: (item: FormasiRecord) => void;
  onCycleStatus: (id: string) => void;
}

const MOBILE_INITIAL_LIMIT = 30;

export function TableView({
  items,
  selectedId,
  statuses,
  onSelect,
  onCycleStatus,
}: TableViewProps) {
  const [showAllMobile, setShowAllMobile] = useState(false);

  const mobileItems =
    showAllMobile || items.length <= MOBILE_INITIAL_LIMIT
      ? items
      : items.slice(0, MOBILE_INITIAL_LIMIT);

  return (
    <>
      <div className="panel-card table-desktop-wrap">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Jabatan &amp; Instansi</th>
                <th>Lokasi Penempatan</th>
                <th>Jenis Formasi</th>
                <th>Kuota / Jurusan (Peluang)</th>
                <th>Penghasilan / Usia</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const loc = splitLokasi(item.lokasi_formasi);
                const av = getInstansiAvatar(item.instansi);
                const isSelected = selectedId === item.id;
                const status = statuses[item.id] ?? "explore";
                const statusMeta = TRACKING_STATUS_META[status];

                return (
                  <tr
                    key={item.id}
                    className={isSelected ? "is-selected" : undefined}
                    onClick={() => onSelect(item)}
                  >
                    <td>
                      <div className="cell-jabatan-row">
                        <span
                          className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}
                          title={item.instansi}
                        >
                          {av.initials}
                        </span>
                        <div className="cell-jabatan-body">
                          <div className="cell-jabatan">{item.nama_jabatan}</div>
                          <div className="cell-instansi">
                            <span>{item.instansi}</span>
                            {item.has_div_rpl && (
                              <span className="badge badge-success">D-IV RPL</span>
                            )}
                            {item.has_div_trpl && (
                              <span className="badge badge-info">D-IV TRPL</span>
                            )}
                            {item.jabatan_kode && (
                              <span className="badge badge-neutral mono">{item.jabatan_kode}</span>
                            )}
                          </div>
                        </div>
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
                          item.jenis_formasi === "UMUM" ? "badge-success" : "badge-warning"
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
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`badge ${statusMeta.badgeClass}`}
                        style={{ cursor: "pointer" }}
                        onClick={() => onCycleStatus(item.id)}
                        title="Klik untuk ubah status pelacakan"
                      >
                        {status === "target" && <Icon name="star" size={11} />}
                        {statusMeta.shortLabel}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Touch-Friendly Card List */}
      <div className="mobile-card-list" aria-label="Daftar formasi mobile">
        {mobileItems.map((item) => {
          const loc = splitLokasi(item.lokasi_formasi);
          const av = getInstansiAvatar(item.instansi);
          const isSelected = selectedId === item.id;
          const status = statuses[item.id] ?? "explore";
          const statusMeta = TRACKING_STATUS_META[status];

          return (
            <article
              key={item.id}
              className={`mobile-formasi-card ${isSelected ? "is-selected" : ""}`}
              onClick={() => onSelect(item)}
            >
              <div className="mobile-card-top">
                <div className="mobile-card-title-wrap">
                  <span className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}>
                    {av.initials}
                  </span>
                  <div>
                    <div className="mobile-card-title">{item.nama_jabatan}</div>
                    <div className="mobile-card-instansi">{item.instansi}</div>
                  </div>
                </div>
                <span
                  className={`peluang-pill mono ${getPeluangTierClass(item.peluang_ratio)}`}
                >
                  {formatRatio(item.peluang_ratio)}
                </span>
              </div>

              <div className="mobile-card-loc">
                <Icon name="map-pin" size={13} style={{ flexShrink: 0, marginTop: "2px" }} />
                <span>{loc.trail ? `${loc.main} · ${loc.trail}` : loc.main}</span>
              </div>

              <div className="mobile-card-badges">
                <span className="badge badge-neutral">
                  {item.jumlah} kuota ÷ {item.jumlah_jurusan} jur
                </span>
                {item.has_div_rpl && <span className="badge badge-success">D-IV RPL</span>}
                {item.has_div_trpl && <span className="badge badge-info">D-IV TRPL</span>}
                <span
                  className={`badge ${
                    item.jenis_formasi === "UMUM" ? "badge-success" : "badge-warning"
                  }`}
                >
                  {item.jenis_formasi}
                </span>
              </div>

              <div className="mobile-card-footer" onClick={(e) => e.stopPropagation()}>
                <div>
                  <div className="salary-text" style={{ fontSize: "var(--text-xs)" }}>
                    {formatRupiah(item.penghasilan_min)} – {formatRupiah(item.penghasilan_max)}
                  </div>
                  <div className="age-text">
                    Usia {item.usia_min ?? "-"}–{item.usia_max ?? "-"} th · {item.persyaratan.length} syarat
                  </div>
                </div>
                <button
                  type="button"
                  className={`badge ${statusMeta.badgeClass}`}
                  style={{ cursor: "pointer", minHeight: "28px", padding: "0 var(--sp-2)" }}
                  onClick={() => onCycleStatus(item.id)}
                >
                  {status === "target" && <Icon name="star" size={11} />}
                  {statusMeta.shortLabel}
                </button>
              </div>
            </article>
          );
        })}

        {!showAllMobile && items.length > MOBILE_INITIAL_LIMIT && (
          <button
            type="button"
            className="btn btn-secondary mobile-load-more"
            onClick={() => setShowAllMobile(true)}
          >
            Tampilkan semua ({items.length} formasi)
          </button>
        )}
      </div>
    </>
  );
}
