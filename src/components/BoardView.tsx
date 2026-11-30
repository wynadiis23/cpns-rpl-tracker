import { useState } from "react";
import {
  formatRatio,
  getInstansiAvatar,
  getPeluangTierClass,
  splitLokasi,
} from "../lib/format";
import {
  BOARD_STATUS_ORDER,
  TRACKING_STATUS_META,
  type TrackingStatus,
} from "../lib/preferences";
import type { FormasiRecord } from "../types";
import { Icon } from "./Icon";

interface BoardViewProps {
  items: FormasiRecord[];
  selectedId: string | null;
  statuses: Record<string, TrackingStatus>;
  onSelect: (item: FormasiRecord) => void;
  onChangeStatus: (id: string, status: TrackingStatus) => void;
}

const MAX_EXPLORE_CARDS = 40;

export function BoardView({
  items,
  selectedId,
  statuses,
  onSelect,
  onChangeStatus,
}: BoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<TrackingStatus | null>(null);

  const columns = BOARD_STATUS_ORDER.map((status) => {
    const colItems = items.filter((r) => (statuses[r.id] ?? "explore") === status);
    return {
      status,
      meta: TRACKING_STATUS_META[status],
      items: colItems,
      totalKuota: colItems.reduce((sum, r) => sum + r.jumlah, 0),
    };
  });

  return (
    <div className="board-grid" aria-label="Papan Kanban pilihan formasi">
      {columns.map((col) => {
        const isDropTarget = dropTarget === col.status;
        const visibleItems =
          col.status === "explore" && col.items.length > MAX_EXPLORE_CARDS
            ? col.items.slice(0, MAX_EXPLORE_CARDS)
            : col.items;
        const hiddenCount = col.items.length - visibleItems.length;

        return (
          <section
            key={col.status}
            className={`board-col ${isDropTarget ? "is-drop-target" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (dropTarget !== col.status) {
                setDropTarget(col.status);
              }
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDropTarget(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
              setDropTarget(null);
              setDraggingId(null);
              if (droppedId) {
                onChangeStatus(droppedId, col.status);
              }
            }}
          >
            <header className="board-col-header">
              <div className="board-col-title-wrap">
                <span
                  className="instansi-dot"
                  style={{ backgroundColor: col.meta.dotColorVar }}
                />
                <h2 className="board-col-title">{col.meta.label}</h2>
                <span className="badge badge-neutral count-pill">{col.items.length}</span>
              </div>
              <span className="panel-header-meta tabular-nums">{col.totalKuota} kuota</span>
            </header>

            <div className="board-col-body">
              {visibleItems.length === 0 ? (
                <div className="board-col-empty">
                  Seret kartu formasi ke kolom ini
                </div>
              ) : (
                visibleItems.map((item) => {
                  const loc = splitLokasi(item.lokasi_formasi);
                  const av = getInstansiAvatar(item.instansi);
                  const isDragging = draggingId === item.id;
                  const isSelected = selectedId === item.id;

                  return (
                    <article
                      key={item.id}
                      draggable
                      className={`board-card ${isDragging ? "is-dragging" : ""} ${
                        isSelected ? "is-selected" : ""
                      }`}
                      onDragStart={(e) => {
                        setDraggingId(item.id);
                        e.dataTransfer.setData("text/plain", item.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropTarget(null);
                      }}
                      onClick={() => onSelect(item)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(item);
                        }
                      }}
                    >
                      <div className="board-card-top">
                        <span className="board-card-title">{item.nama_jabatan}</span>
                        <span
                          className={`peluang-pill mono ${getPeluangTierClass(item.peluang_ratio)}`}
                          style={{ fontSize: "var(--text-xs)" }}
                        >
                          {formatRatio(item.peluang_ratio)}
                        </span>
                      </div>

                      <div className="board-card-loc">
                        <Icon name="map-pin" size={12} />
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {loc.main}
                        </span>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                        {item.has_div_rpl && (
                          <span className="badge badge-success">D-IV RPL</span>
                        )}
                        {item.has_div_trpl && (
                          <span className="badge badge-info">D-IV TRPL</span>
                        )}
                        <span className="badge badge-neutral">
                          {item.jumlah} kuota / {item.jumlah_jurusan} jur
                        </span>
                      </div>

                      <div className="board-card-footer">
                        <div className="board-card-instansi">
                          <span className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}>
                            {av.initials}
                          </span>
                          <span className="board-card-instansi-name">{item.instansi}</span>
                        </div>
                        <span
                          className="board-card-drag-grip"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Icon name="grip-vertical" size={13} />
                        </span>
                        <div
                          className="board-card-mobile-status"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="custom-select">
                            <select
                              aria-label={`Pindahkan status ${item.nama_jabatan}`}
                              value={col.status}
                              onChange={(e) =>
                                onChangeStatus(item.id, e.target.value as TrackingStatus)
                              }
                            >
                              {BOARD_STATUS_ORDER.map((st) => (
                                <option key={st} value={st}>
                                  {TRACKING_STATUS_META[st].shortLabel}
                                </option>
                              ))}
                            </select>
                            <span className="custom-select-caret">
                              <Icon name="chevron-down" size={11} />
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              {hiddenCount > 0 && (
                <div className="board-more-note">
                  +{hiddenCount} formasi lainnya — gunakan filter atau pencarian untuk mempersempit
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
