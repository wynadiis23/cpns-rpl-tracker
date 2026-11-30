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

export function TableView({
  items,
  selectedId,
  statuses,
  onSelect,
  onCycleStatus,
}: TableViewProps) {
  return (
    <div className="panel-card">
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
  );
}
