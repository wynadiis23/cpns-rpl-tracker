import { useEffect, useState } from "react";
import {
  formatDateTime,
  formatRatio,
  formatRupiah,
  getInstansiAvatar,
  isTargetJurusan,
  splitPendidikan,
  stripHtmlTags,
} from "../lib/format";
import {
  BOARD_STATUS_ORDER,
  TRACKING_STATUS_META,
  type TrackingStatus,
} from "../lib/preferences";
import type { FormasiRecord } from "../types";
import { Icon } from "./Icon";

interface DetailDrawerProps {
  record: FormasiRecord | null;
  status: TrackingStatus;
  note: string;
  onClose: () => void;
  onChangeStatus: (id: string, status: TrackingStatus) => void;
  onSaveNote: (id: string, note: string) => void;
}

export function DetailDrawer({
  record,
  status,
  note,
  onClose,
  onChangeStatus,
  onSaveNote,
}: DetailDrawerProps) {
  const [draftNote, setDraftNote] = useState(note);

  useEffect(() => {
    setDraftNote(note);
  }, [note, record?.id]);

  useEffect(() => {
    if (!record) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [record, onClose]);

  if (!record) return null;

  const av = getInstansiAvatar(record.instansi);
  const pendidikanList = splitPendidikan(record.nama_pendidikan);

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Detail formasi"
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--sp-3)", minWidth: 0 }}>
            <span className={`avatar avatar-lg avatar-tone-${av.toneIndex}`}>
              {av.initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <h2 className="drawer-title">{record.nama_jabatan}</h2>
              <div className="cell-instansi">
                <span>{record.instansi}</span>
                <span className="badge badge-info">{record.nama_event}</span>
                {record.jabatan_kode && (
                  <span className="badge badge-neutral mono">{record.jabatan_kode}</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup panel detail"
            title="Tutup (Esc)"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Interactive Properties Row (Status Tracking) */}
          <div className="drawer-properties">
            <div className="drawer-prop-group">
              <span className="drawer-prop-label">Status Pilihan</span>
              <div className="custom-select">
                <select
                  aria-label="Status Pilihan Formasi"
                  value={status}
                  onChange={(e) =>
                    onChangeStatus(record.id, e.target.value as TrackingStatus)
                  }
                >
                  {BOARD_STATUS_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {TRACKING_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <span className="custom-select-caret">
                  <Icon name="chevron-down" size={13} />
                </span>
              </div>
            </div>

            <div className="drawer-prop-group">
              {record.has_div_rpl && (
                <span className="badge badge-success">D-IV RPL</span>
              )}
              {record.has_div_trpl && (
                <span className="badge badge-info">D-IV TRPL</span>
              )}
              <span
                className={`badge ${
                  record.jenis_formasi === "UMUM" ? "badge-success" : "badge-warning"
                }`}
              >
                {record.jenis_formasi}
              </span>
            </div>
          </div>

          <div className="detail-grid-3">
            <div className="detail-box">
              <div className="detail-box-label">Kuota Kebutuhan</div>
              <div className="detail-box-value tabular-nums">
                {record.jumlah} ({record.jenis_formasi})
              </div>
            </div>
            <div className="detail-box">
              <div className="detail-box-label">Jumlah Jurusan</div>
              <div className="detail-box-value tabular-nums">
                {record.jumlah_jurusan} Jurusan
              </div>
            </div>
            <div className="detail-box">
              <div className="detail-box-label">Kuota / Jurusan</div>
              <div className="detail-box-value mono">
                {formatRatio(record.peluang_ratio)}
              </div>
            </div>
          </div>

          <div className="detail-grid-2">
            <div className="detail-box">
              <div className="detail-box-label">Rentang Penghasilan</div>
              <div className="detail-box-value tabular-nums">
                {formatRupiah(record.penghasilan_min)} –{" "}
                {formatRupiah(record.penghasilan_max)}
              </div>
            </div>
            <div className="detail-box">
              <div className="detail-box-label">Rentang Usia</div>
              <div className="detail-box-value tabular-nums">
                {record.usia_min ?? "-"} – {record.usia_max ?? "-"} Tahun
              </div>
            </div>
          </div>

          <div>
            <h3 className="drawer-section-title">Catatan Pribadi (Tersimpan Otomatis)</h3>
            <textarea
              className="notes-textarea"
              placeholder="Tulis catatan pertimbangan lokasi, syarat berkas, atau alasan memilih formasi ini..."
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              onBlur={() => onSaveNote(record.id, draftNote)}
            />
          </div>

          <div>
            <h3 className="drawer-section-title">Unit / Lokasi Penempatan</h3>
            <div className="jobdesc-box">{record.lokasi_formasi}</div>
          </div>

          {record.jobdesc && (
            <div>
              <h3 className="drawer-section-title">Uraian Tugas (Jobdesc)</h3>
              <div className="jobdesc-box">{record.jobdesc}</div>
            </div>
          )}

          <div>
            <h3 className="drawer-section-title">
              Kualifikasi Pendidikan ({pendidikanList.length})
            </h3>
            <div className="edu-tags">
              {pendidikanList.map((edu) => (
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
            <h3 className="drawer-section-title">
              Persyaratan Khusus &amp; Dokumen ({record.persyaratan.length})
            </h3>
            {record.persyaratan.length === 0 ? (
              <div className="jobdesc-box">Tidak ada persyaratan tambahan tercatat.</div>
            ) : (
              <ul className="req-list">
                {record.persyaratan.map((req) => (
                  <li key={req.id} className="req-item">
                    <div className="req-item-head">
                      <span
                        className={`badge ${req.mandatory === 1 ? "badge-warning" : "badge-neutral"}`}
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
            ID Formasi: {record.id} · Sinkronisasi: {formatDateTime(record.synced_at)}
          </div>
        </div>
      </aside>
    </div>
  );
}
