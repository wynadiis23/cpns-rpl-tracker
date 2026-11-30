import { useEffect, useMemo, useRef, useState } from "react";
import { formatRatio, getInstansiAvatar, getPeluangTierClass, splitLokasi } from "../lib/format";
import type { WorkspaceView } from "../lib/preferences";
import type { ThemeMode } from "../lib/theme";
import type { FormasiRecord, FormasiStats } from "../types";
import { Icon, type IconName } from "./Icon";

interface CommandPaletteProps {
  open: boolean;
  records: FormasiRecord[];
  stats: FormasiStats;
  theme: ThemeMode;
  onClose: () => void;
  onSelectRecord: (record: FormasiRecord) => void;
  onSelectView: (view: WorkspaceView) => void;
  onSelectInstansi: (instansi: string) => void;
  onToggleTheme: () => void;
  onSync: () => void;
  onExportCsv: () => void;
}

interface PaletteCommand {
  id: string;
  group: "Aksi" | "Tampilan" | "Instansi" | "Formasi";
  title: string;
  subtitle?: string;
  icon: IconName;
  badgeText?: string;
  badgeClass?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  records,
  stats,
  theme,
  onClose,
  onSelectRecord,
  onSelectView,
  onSelectInstansi,
  onToggleTheme,
  onSync,
  onExportCsv,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<PaletteCommand[]>(() => {
    const q = query.trim().toLowerCase();

    const baseCommands: PaletteCommand[] = [
      {
        id: "view-overview",
        group: "Tampilan",
        title: "Buka Ringkasan (Overview)",
        icon: "home",
        run: () => onSelectView("overview"),
      },
      {
        id: "view-table",
        group: "Tampilan",
        title: "Buka Tampilan Tabel",
        icon: "table",
        run: () => onSelectView("table"),
      },
      {
        id: "view-list",
        group: "Tampilan",
        title: "Buka Daftar Terkelompok",
        icon: "list",
        run: () => onSelectView("list"),
      },
      {
        id: "view-board",
        group: "Tampilan",
        title: "Buka Papan Pilihan (Kanban)",
        icon: "kanban",
        run: () => onSelectView("board"),
      },
      {
        id: "act-sync",
        group: "Aksi",
        title: "Sinkronkan Data BKN Terbaru",
        subtitle: "Ambil feed terbaru dari api-rekrutmen.bkn.go.id",
        icon: "refresh-cw",
        run: onSync,
      },
      {
        id: "act-export",
        group: "Aksi",
        title: "Ekspor Data ke CSV",
        icon: "download",
        run: onExportCsv,
      },
      {
        id: "act-theme",
        group: "Aksi",
        title:
          theme === "light"
            ? "Ganti ke Mode Gelap (Dark)"
            : "Ganti ke Mode Terang (Light)",
        icon: theme === "light" ? "moon" : "sun",
        run: onToggleTheme,
      },
    ];

    const instansiCommands: PaletteCommand[] = stats.by_instansi
      .slice(0, 12)
      .map((row) => ({
        id: `inst-${row.instansi}`,
        group: "Instansi",
        title: row.instansi,
        subtitle: `${row.count} formasi · ${row.kuota} kuota`,
        icon: "building-2",
        run: () => {
          onSelectInstansi(row.instansi);
          onSelectView("table");
        },
      }));

    const matchingRecords: PaletteCommand[] = (
      q === ""
        ? [...records].sort((a, b) => b.peluang_ratio - a.peluang_ratio).slice(0, 6)
        : records
            .filter((r) =>
              `${r.nama_jabatan} ${r.instansi} ${r.lokasi_formasi} ${r.nama_pendidikan}`
                .toLowerCase()
                .includes(q),
            )
            .slice(0, 10)
    ).map((r) => {
      const loc = splitLokasi(r.lokasi_formasi);
      return {
        id: `rec-${r.id}`,
        group: "Formasi",
        title: r.nama_jabatan,
        subtitle: `${r.instansi} · ${loc.main}`,
        icon: "briefcase",
        badgeText: formatRatio(r.peluang_ratio),
        badgeClass: `peluang-pill mono ${getPeluangTierClass(r.peluang_ratio)}`,
        run: () => onSelectRecord(r),
      };
    });

    const filteredStatic = [...baseCommands, ...instansiCommands].filter((cmd) => {
      if (!q) return cmd.group !== "Instansi";
      return `${cmd.title} ${cmd.subtitle ?? ""}`.toLowerCase().includes(q);
    });

    return [...matchingRecords, ...filteredStatic].slice(0, 16);
  }, [
    query,
    records,
    stats.by_instansi,
    theme,
    onSelectView,
    onSync,
    onExportCsv,
    onToggleTheme,
    onSelectInstansi,
    onSelectRecord,
  ]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0,
      );
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
      onClose();
    }
  };

  let lastGroup = "";

  return (
    <div
      className="cmd-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="cmd-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-input-row">
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            placeholder="Cari jabatan, instansi, lokasi, atau ketik perintah..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>

        <div className="cmd-results">
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: "var(--sp-6)" }}>
              <p>Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;</p>
            </div>
          ) : (
            items.map((item, idx) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const av =
                item.group === "Instansi" ? getInstansiAvatar(item.title) : null;

              return (
                <div key={item.id}>
                  {showGroup && <div className="cmd-group-label">{item.group}</div>}
                  <button
                    type="button"
                    className={`cmd-item ${idx === activeIndex ? "is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                  >
                    <div className="cmd-item-left">
                      {av ? (
                        <span className={`avatar avatar-sm avatar-tone-${av.toneIndex}`}>
                          {av.initials}
                        </span>
                      ) : (
                        <Icon name={item.icon} size={15} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div className="cmd-item-title">{item.title}</div>
                        {item.subtitle && (
                          <div className="cmd-item-sub">{item.subtitle}</div>
                        )}
                      </div>
                    </div>
                    {item.badgeText && (
                      <span className={item.badgeClass}>{item.badgeText}</span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="cmd-footer">
          <div className="cmd-hints">
            <span>
              <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> navigasi
            </span>
            <span>
              <kbd className="kbd">Enter</kbd> pilih
            </span>
          </div>
          <span>CASN RPL Workspace</span>
        </div>
      </div>
    </div>
  );
}
