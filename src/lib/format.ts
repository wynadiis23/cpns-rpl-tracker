import type { FormasiRecord } from "../types";

export function formatRupiah(amount: number | null): string {
  if (amount == null) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return "0";
  if (ratio >= 0.1) return ratio.toFixed(3).replace(".", ",");
  return ratio.toFixed(4).replace(".", ",");
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Belum pernah sinkronisasi";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function stripHtmlTags(raw: string): string {
  return raw.replace(/<\/?[^>]+(>|$)/g, "").trim();
}

export function splitLokasi(lokasi: string): { main: string; trail: string } {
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

export function splitPendidikan(pendidikan: string): string[] {
  const seen = new Set<string>();
  for (const item of pendidikan.split("|")) {
    const cleaned = item.trim();
    if (cleaned) seen.add(cleaned);
  }
  return [...seen];
}

export function isTargetJurusan(jurusan: string): boolean {
  const lower = jurusan.toLowerCase();
  return /\bd-?iv\b/.test(lower) && lower.includes("rekayasa perangkat lunak");
}

export function getPeluangTierClass(ratio: number): string {
  if (ratio >= 0.25) return "peluang-high";
  if (ratio >= 0.05) return "peluang-mid";
  return "peluang-low";
}

export function getPeluangTierLabel(ratio: number): string {
  if (ratio >= 0.25) return "Peluang Tinggi (≥ 0,25)";
  if (ratio >= 0.05) return "Peluang Sedang (0,05 – 0,24)";
  return "Kompetitif (< 0,05)";
}

/** Produces deterministic 2-letter initials and a stable tone index (0..7) for an agency name. */
export function getInstansiAvatar(name: string): {
  initials: string;
  toneIndex: number;
  dotColor: string;
} {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let initials = "IN";
  if (words.length >= 2) {
    initials = `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
  } else if (words.length === 1 && words[0]) {
    initials = words[0].slice(0, 2).toUpperCase();
  }

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const toneIndex = hash % 8;
  const dotColors = [
    "var(--av-1-fg)",
    "var(--av-2-fg)",
    "var(--av-3-fg)",
    "var(--av-4-fg)",
    "var(--av-5-fg)",
    "var(--av-6-fg)",
    "var(--av-7-fg)",
    "var(--av-8-fg)",
  ];
  return {
    initials,
    toneIndex,
    dotColor: dotColors[toneIndex] ?? "var(--accent)",
  };
}

export function exportCsv(items: FormasiRecord[]): void {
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
