import { useMemo, useState } from "react";
import {
  formatRatio,
  formatRupiah,
  getInstansiAvatar,
  getPeluangTierClass,
  getPeluangTierLabel,
  splitLokasi,
} from "../lib/format";
import {
  TRACKING_STATUS_META,
  type ListGroupBy,
  type TrackingStatus,
} from "../lib/preferences";
import type { FormasiRecord } from "../types";
import { Icon } from "./Icon";

interface ListViewProps {
  items: FormasiRecord[];
  selectedId: string | null;
  groupBy: ListGroupBy;
  statuses: Record<string, TrackingStatus>;
  onChangeGroupBy: (groupBy: ListGroupBy) => void;
  onSelect: (item: FormasiRecord) => void;
  onCycleStatus: (id: string) => void;
}

interface ItemGroup {
  key: string;
  label: string;
  dotColor?: string;
  items: FormasiRecord[];
  totalKuota: number;
}

export function ListView({
  items,
  selectedId,
  groupBy,
  statuses,
  onChangeGroupBy,
  onSelect,
  onCycleStatus,
}: ListViewProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const groups = useMemo<ItemGroup[]>(() => {
    const map = new Map<string, ItemGroup>();

    for (const item of items) {
      let key: string;
      let label: string;
      let dotColor: string | undefined;

      if (groupBy === "peluang") {
        label = getPeluangTierLabel(item.peluang_ratio);
        key = label;
        dotColor =
          item.peluang_ratio >= 0.25
            ? "var(--tone-success-fg)"
            : item.peluang_ratio >= 0.05
              ? "var(--tone-info-fg)"
              : "var(--text-muted)";
      } else if (groupBy === "status") {
        const st = statuses[item.id] ?? "explore";
        key = st;
        label = TRACKING_STATUS_META[st].label;
        dotColor = TRACKING_STATUS_META[st].dotColorVar;
      } else {
        key = item.instansi;
        label = item.instansi;
        dotColor = getInstansiAvatar(item.instansi).dotColor;
      }

      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
        existing.totalKuota += item.jumlah;
      } else {
        map.set(key, {
          key,
          label,
          dotColor,
          items: [item],
          totalKuota: item.jumlah,
        });
      }
    }

    return [...map.values()];
  }, [items, groupBy, statuses]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)" }}>
      <div
        className="panel-card"
        style={{
          padding: "var(--sp-2) var(--sp-4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--sp-3)",
        }}
      >
        <span className="panel-header-meta">
          {groups.length} kelompok · {items.length} formasi
        </span>
        <div className="list-toolbar-extra">
          <label htmlFor="list-group-select" className="panel-header-meta">
            Kelompokkan:
          </label>
          <div className="custom-select">
            <select
              id="list-group-select"
              value={groupBy}
              onChange={(e) => onChangeGroupBy(e.target.value as ListGroupBy)}
            >
              <option value="instansi">Instansi</option>
              <option value="peluang">Tingkat Peluang</option>
              <option value="status">Status Pilihan</option>
            </select>
            <span className="custom-select-caret">
              <Icon name="chevron-down" size={13} />
            </span>
          </div>
        </div>
      </div>

      <div className="list-groups">
        {groups.map((group) => {
          const isCollapsed = Boolean(collapsedGroups[group.key]);
          return (
            <section
              key={group.key}
              className={`list-group ${isCollapsed ? "is-collapsed" : ""}`}
            >
              <button
                type="button"
                className="list-group-header"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={!isCollapsed}
              >
                <div className="list-group-left">
                  <Icon
                    name={isCollapsed ? "chevron-right" : "chevron-down"}
                    size={14}
                  />
                  {group.dotColor && (
                    <span
                      className="instansi-dot"
                      style={{ backgroundColor: group.dotColor }}
                    />
                  )}
                  <span className="list-group-title">{group.label}</span>
                  <span className="badge badge-neutral">{group.items.length}</span>
                </div>
                <span className="list-group-meta">{group.totalKuota} kuota</span>
              </button>

              {!isCollapsed &&
                group.items.map((item) => {
                  const loc = splitLokasi(item.lokasi_formasi);
                  const av = getInstansiAvatar(item.instansi);
                  const status = statuses[item.id] ?? "explore";
                  const statusMeta = TRACKING_STATUS_META[status];
                  const isSelected = selectedId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`list-row ${isSelected ? "is-selected" : ""}`}
                      onClick={() => onSelect(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(item);
                        }
                      }}
                    >
                      <div className="list-row-primary">
                        <span className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}>
                          {av.initials}
                        </span>
                        <div className="list-row-titles">
                          <span className="list-row-title">{item.nama_jabatan}</span>
                          <span className="list-row-sub">
                            {item.instansi}
                            {item.has_div_rpl ? " · D-IV RPL" : ""}
                            {item.has_div_trpl ? " · D-IV TRPL" : ""}
                          </span>
                        </div>
                      </div>

                      <div className="list-row-titles list-row-hide-sm">
                        <span className="list-row-title">{loc.main}</span>
                        {loc.trail && <span className="list-row-sub">{loc.trail}</span>}
                      </div>

                      <div className="list-row-hide-md">
                        <span className="salary-text" style={{ fontSize: "var(--text-xs)" }}>
                          {formatRupiah(item.penghasilan_max)}
                        </span>
                      </div>

                      <div>
                        <span
                          className={`peluang-pill mono ${getPeluangTierClass(item.peluang_ratio)}`}
                        >
                          {formatRatio(item.peluang_ratio)}
                        </span>
                      </div>

                      <div
                        className="list-row-hide-sm"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className={`badge ${statusMeta.badgeClass}`}
                          style={{ cursor: "pointer" }}
                          onClick={() => onCycleStatus(item.id)}
                          title="Klik untuk ubah status pelacakan"
                        >
                          {statusMeta.shortLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
