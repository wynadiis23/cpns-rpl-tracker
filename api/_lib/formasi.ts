import type {
  BknFormasiRaw,
  CompactFormasiItem,
  FormasiQuery,
  FormasiRecord,
  FormasiSnapshot,
  FormasiStats,
  PersyaratanItem,
} from "./types.js";

export const BKN_EVENT_URL = "https://api-rekrutmen.bkn.go.id/portal/api/event";
export const BKN_SPF_BASE_URL = "https://api-rekrutmen.bkn.go.id/portal/api/spf";
export const DEFAULT_CASN_NASIONAL_EVENT_ID = "01a1f6d0-b9de-7098-8ffc-ea929f5ad285";
export const BKN_SPF_URL = `${BKN_SPF_BASE_URL}/${DEFAULT_CASN_NASIONAL_EVENT_ID}`;

export const BKN_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br, zstd",
  Referer: "https://sscasn.bkn.go.id/",
  Origin: "https://sscasn.bkn.go.id",
  Connection: "keep-alive",
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-site",
  Priority: "u=4",
  Pragma: "no-cache",
  "Cache-Control": "no-cache",
};

interface BknEventItem {
  event_id: string;
  nama_event: string;
}

interface BknEventApiResponse {
  status: number;
  error: boolean;
  message: string;
  data: BknEventItem[];
}

interface BknApiResponse {
  status: number;
  error: boolean;
  message: string;
  data: BknFormasiRaw[];
}

/** Splits pipe-delimited education list into unique normalized major names. */
export function parsePendidikanList(namaPendidikan: string | null | undefined): string[] {
  if (!namaPendidikan) return [];
  const seen = new Set<string>();
  for (const raw of namaPendidikan.split("|")) {
    const cleaned = raw.trim();
    if (cleaned) {
      seen.add(cleaned);
    }
  }
  return [...seen];
}

/** Checks exact D-IV Rekayasa Perangkat Lunak vs D-IV Teknologi Rekayasa Perangkat Lunak tokens. */
export function analyzeDivRplTokens(namaPendidikan: string | null | undefined): {
  hasDivRpl: boolean;
  hasDivTrpl: boolean;
  matchesAnyDivRpl: boolean;
  jumlahJurusan: number;
} {
  const list = parsePendidikanList(namaPendidikan);
  let hasDivRpl = false;
  let hasDivTrpl = false;
  let matchesAnyDivRpl = false;

  for (const token of list) {
    const lower = token.toLowerCase();
    const isDiv = /\bd-?iv\b/.test(lower);
    if (!isDiv || !lower.includes("rekayasa perangkat lunak")) continue;

    matchesAnyDivRpl = true;
    if (lower.includes("teknologi rekayasa perangkat lunak")) {
      hasDivTrpl = true;
    } else {
      hasDivRpl = true;
    }
  }

  return {
    hasDivRpl,
    hasDivTrpl,
    matchesAnyDivRpl,
    jumlahJurusan: list.length,
  };
}

/** Checks whether a formation belongs to Seleksi CASN Nasional and accepts D-IV (Teknologi) Rekayasa Perangkat Lunak. */
export function isTargetFormasi(row: BknFormasiRaw): boolean {
  const eventName = (row.nama_event ?? "").toLowerCase();
  if (!eventName.includes("seleksi casn nasional")) return false;
  return analyzeDivRplTokens(row.nama_pendidikan).matchesAnyDivRpl;
}

/** Compacts matched raw BKN formations into a deduplicated snapshot payload. */
export function buildCompactSnapshot(
  rawRows: BknFormasiRaw[],
  totalFetched: number,
  syncedAt: string,
): FormasiSnapshot {
  const persyaratanDict: Record<string, PersyaratanItem> = {};
  const fingerprintToKey = new Map<string, string>();
  let nextKeyIndex = 0;

  const items: CompactFormasiItem[] = rawRows.map((raw) => {
    const analysis = analyzeDivRplTokens(raw.nama_pendidikan);
    const kuota = raw.jumlah ?? 0;
    const peluangRatio = analysis.jumlahJurusan > 0 ? kuota / analysis.jumlahJurusan : 0;

    const reqKeys: string[] = [];
    if (Array.isArray(raw.persyaratan)) {
      for (const req of raw.persyaratan) {
        const fingerprint = `${req.id}|${req.mandatory}|${req.nama}`;
        let key = fingerprintToKey.get(fingerprint);
        if (!key) {
          key = String(nextKeyIndex++);
          fingerprintToKey.set(fingerprint, key);
          persyaratanDict[key] = req;
        }
        reqKeys.push(key);
      }
    }

    return {
      id: raw.id,
      event_id: raw.event_id ?? null,
      nama_event: raw.nama_event ?? "",
      rekrutmen_id: raw.rekrutmen_id ?? null,
      instansi: raw.instansi ?? "-",
      jenis_pengadaan: raw.jenis_pengadaan ?? null,
      jenis_formasi: raw.jenis_formasi ?? "UMUM",
      periode: raw.periode ?? null,
      jabatan_kode: raw.jabatan_kode ?? null,
      nama_jabatan: raw.nama_jabatan ?? "-",
      group_pendidikan: raw.group_pendidikan ?? null,
      nama_pendidikan: raw.nama_pendidikan ?? "",
      lokasi_formasi: raw.lokasi_formasi ?? "-",
      is_disabilitas: raw.is_disabilitas != null ? String(raw.is_disabilitas) : null,
      jumlah: kuota,
      jumlah_jurusan: analysis.jumlahJurusan,
      peluang_ratio: peluangRatio,
      has_div_rpl: analysis.hasDivRpl,
      has_div_trpl: analysis.hasDivTrpl,
      usia_min: raw.usia_min ?? null,
      usia_max: raw.usia_max ?? null,
      jobdesc: raw.jobdesc ?? null,
      penghasilan_min: raw.penghasilan_min ?? null,
      penghasilan_max: raw.penghasilan_max ?? null,
      is_butuh_str: raw.is_butuh_str != null ? String(raw.is_butuh_str) : null,
      persyaratan_keys: reqKeys,
    };
  });

  return {
    version: 1,
    syncedAt,
    totalFetched,
    totalMatched: items.length,
    persyaratanDict,
    items,
  };
}

/** Expands a compact snapshot back into full FormasiRecord objects for UI consumption. */
export function hydrateSnapshot(snapshot: FormasiSnapshot): FormasiRecord[] {
  return snapshot.items.map((item) => ({
    id: item.id,
    event_id: item.event_id,
    nama_event: item.nama_event,
    rekrutmen_id: item.rekrutmen_id,
    instansi: item.instansi,
    jenis_pengadaan: item.jenis_pengadaan,
    jenis_formasi: item.jenis_formasi,
    periode: item.periode,
    jabatan_kode: item.jabatan_kode,
    nama_jabatan: item.nama_jabatan,
    group_pendidikan: item.group_pendidikan,
    nama_pendidikan: item.nama_pendidikan,
    lokasi_formasi: item.lokasi_formasi,
    is_disabilitas: item.is_disabilitas,
    jumlah: item.jumlah,
    jumlah_jurusan: item.jumlah_jurusan,
    peluang_ratio: item.peluang_ratio,
    has_div_rpl: item.has_div_rpl,
    has_div_trpl: item.has_div_trpl,
    usia_min: item.usia_min,
    usia_max: item.usia_max,
    jobdesc: item.jobdesc,
    penghasilan_min: item.penghasilan_min,
    penghasilan_max: item.penghasilan_max,
    is_butuh_str: item.is_butuh_str,
    persyaratan: item.persyaratan_keys
      .map((key) => snapshot.persyaratanDict[key])
      .filter((req): req is PersyaratanItem => Boolean(req)),
    synced_at: snapshot.syncedAt,
  }));
}

/** Resolves active Seleksi CASN Nasional event IDs from the BKN event endpoint, falling back to default. */
async function resolveCasnNasionalEventIds(): Promise<string[]> {
  try {
    const response = await fetch(BKN_EVENT_URL, {
      method: "GET",
      headers: BKN_HEADERS,
      cache: "no-store",
    });
    if (!response.ok) {
      return [DEFAULT_CASN_NASIONAL_EVENT_ID];
    }
    const payload = (await response.json()) as BknEventApiResponse;
    if (!payload || !Array.isArray(payload.data)) {
      return [DEFAULT_CASN_NASIONAL_EVENT_ID];
    }
    const matchedIds = payload.data
      .filter((ev) => (ev.nama_event ?? "").toLowerCase().includes("seleksi casn nasional"))
      .map((ev) => ev.event_id)
      .filter(Boolean);
    return matchedIds.length > 0 ? matchedIds : [DEFAULT_CASN_NASIONAL_EVENT_ID];
  } catch {
    return [DEFAULT_CASN_NASIONAL_EVENT_ID];
  }
}

/** Fetches the live BKN formation feed, filters to target records, and builds a compact snapshot. */
export async function fetchAndBuildBknSnapshot(): Promise<FormasiSnapshot> {
  const syncedAt = new Date().toISOString();
  const eventIds = await resolveCasnNasionalEventIds();

  let totalFetched = 0;
  const matched: BknFormasiRaw[] = [];

  for (const eventId of eventIds) {
    const url = `${BKN_SPF_BASE_URL}/${encodeURIComponent(eventId)}`;
    const response = await fetch(url, {
      method: "GET",
      headers: BKN_HEADERS,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`BKN API HTTP ${response.status} ${response.statusText}`);
    }

    const payload = (await response.json()) as BknApiResponse;
    if (!payload || !Array.isArray(payload.data)) {
      throw new Error("Format respons BKN API tidak valid (field data tidak ditemukan).");
    }

    totalFetched += payload.data.length;
    for (const row of payload.data) {
      if (isTargetFormasi(row)) {
        matched.push(row);
      }
    }
  }

  return buildCompactSnapshot(matched, totalFetched, syncedAt);
}

/** Filters and sorts FormasiRecord list in memory. */
export function filterAndSortFormasi(
  records: FormasiRecord[],
  query: FormasiQuery,
): FormasiRecord[] {
  const qLower = (query.q ?? "").trim().toLowerCase();

  const filtered = records.filter((item) => {
    if (!item.nama_event.toLowerCase().includes("seleksi casn nasional")) {
      return false;
    }
    if (!item.has_div_rpl && !item.has_div_trpl) {
      return false;
    }
    if (query.instansi && query.instansi !== "ALL" && item.instansi !== query.instansi) {
      return false;
    }
    if (
      query.jenis_formasi &&
      query.jenis_formasi !== "ALL" &&
      item.jenis_formasi !== query.jenis_formasi
    ) {
      return false;
    }
    if (query.jabatan && query.jabatan !== "ALL" && item.nama_jabatan !== query.jabatan) {
      return false;
    }
    if (query.jurusan_variant === "DIV_RPL" && !item.has_div_rpl) {
      return false;
    }
    if (query.jurusan_variant === "DIV_TRPL" && !item.has_div_trpl) {
      return false;
    }
    if (qLower !== "") {
      const haystack = [
        item.instansi,
        item.nama_jabatan,
        item.lokasi_formasi,
        item.nama_pendidikan,
        item.jobdesc ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(qLower)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = query.sort ?? "peluang_desc";
  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "peluang_desc":
        return (
          b.peluang_ratio - a.peluang_ratio ||
          b.jumlah - a.jumlah ||
          a.jumlah_jurusan - b.jumlah_jurusan ||
          a.lokasi_formasi.localeCompare(b.lokasi_formasi)
        );
      case "peluang_asc":
        return (
          a.peluang_ratio - b.peluang_ratio ||
          a.jumlah - b.jumlah ||
          b.jumlah_jurusan - a.jumlah_jurusan ||
          a.lokasi_formasi.localeCompare(b.lokasi_formasi)
        );
      case "kuota_desc":
        return (
          b.jumlah - a.jumlah ||
          b.peluang_ratio - a.peluang_ratio ||
          a.instansi.localeCompare(b.instansi)
        );
      case "kuota_asc":
        return (
          a.jumlah - b.jumlah ||
          b.peluang_ratio - a.peluang_ratio ||
          a.instansi.localeCompare(b.instansi)
        );
      case "jurusan_asc":
        return (
          a.jumlah_jurusan - b.jumlah_jurusan ||
          b.jumlah - a.jumlah ||
          a.lokasi_formasi.localeCompare(b.lokasi_formasi)
        );
      case "gaji_desc":
        return (
          (b.penghasilan_max ?? 0) - (a.penghasilan_max ?? 0) ||
          (b.penghasilan_min ?? 0) - (a.penghasilan_min ?? 0) ||
          b.peluang_ratio - a.peluang_ratio
        );
      case "instansi":
        return (
          a.instansi.localeCompare(b.instansi) ||
          b.peluang_ratio - a.peluang_ratio ||
          a.lokasi_formasi.localeCompare(b.lokasi_formasi)
        );
      case "lokasi":
        return (
          a.lokasi_formasi.localeCompare(b.lokasi_formasi) ||
          a.instansi.localeCompare(b.instansi)
        );
    }
  });
}

/** Computes aggregate statistics and filter options from FormasiRecord list. */
export function computeFormasiStats(records: FormasiRecord[]): FormasiStats {
  const instansiMap = new Map<string, { count: number; kuota: number }>();
  const jenisMap = new Map<string, { count: number; kuota: number }>();
  const jabatanMap = new Map<string, { count: number; kuota: number }>();

  let totalKuota = 0;
  let divRplCount = 0;
  let divTrplCount = 0;
  let best: FormasiRecord | null = null;

  for (const r of records) {
    totalKuota += r.jumlah;
    if (r.has_div_rpl) divRplCount += 1;
    if (r.has_div_trpl) divTrplCount += 1;

    if (
      !best ||
      r.peluang_ratio > best.peluang_ratio ||
      (r.peluang_ratio === best.peluang_ratio && r.jumlah > best.jumlah)
    ) {
      best = r;
    }

    const instEntry = instansiMap.get(r.instansi) ?? { count: 0, kuota: 0 };
    instEntry.count += 1;
    instEntry.kuota += r.jumlah;
    instansiMap.set(r.instansi, instEntry);

    const jenisEntry = jenisMap.get(r.jenis_formasi) ?? { count: 0, kuota: 0 };
    jenisEntry.count += 1;
    jenisEntry.kuota += r.jumlah;
    jenisMap.set(r.jenis_formasi, jenisEntry);

    const jabEntry = jabatanMap.get(r.nama_jabatan) ?? { count: 0, kuota: 0 };
    jabEntry.count += 1;
    jabEntry.kuota += r.jumlah;
    jabatanMap.set(r.nama_jabatan, jabEntry);
  }

  return {
    total_formasi: records.length,
    total_kuota: totalKuota,
    total_instansi: instansiMap.size,
    total_jabatan: jabatanMap.size,
    div_rpl_count: divRplCount,
    div_trpl_count: divTrplCount,
    best_peluang: best
      ? {
          id: best.id,
          instansi: best.instansi,
          nama_jabatan: best.nama_jabatan,
          lokasi_formasi: best.lokasi_formasi,
          jumlah: best.jumlah,
          jumlah_jurusan: best.jumlah_jurusan,
          peluang_ratio: best.peluang_ratio,
        }
      : null,
    by_jenis_formasi: [...jenisMap.entries()]
      .map(([jenis_formasi, v]) => ({ jenis_formasi, ...v }))
      .sort((a, b) => b.kuota - a.kuota || a.jenis_formasi.localeCompare(b.jenis_formasi)),
    by_instansi: [...instansiMap.entries()]
      .map(([instansi, v]) => ({ instansi, ...v }))
      .sort(
        (a, b) =>
          b.kuota - a.kuota || b.count - a.count || a.instansi.localeCompare(b.instansi),
      ),
    by_jabatan: [...jabatanMap.entries()]
      .map(([nama_jabatan, v]) => ({ nama_jabatan, ...v }))
      .sort(
        (a, b) =>
          b.kuota - a.kuota || b.count - a.count || a.nama_jabatan.localeCompare(b.nama_jabatan),
      ),
  };
}
