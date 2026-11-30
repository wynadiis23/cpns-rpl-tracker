export interface PersyaratanItem {
  id: string;
  nama: string;
  mandatory: number;
  jenis_formasi_id: string | null;
  jenis_formasi_nama: string | null;
  jabatan_id: string | null;
  lokasi_formasi_id: string | null;
}

export interface BknFormasiRaw {
  id: string;
  event_id: string | null;
  nama_event: string | null;
  rekrutmen_id: string | null;
  instansi: string | null;
  jenis_pengadaan: string | null;
  jenis_formasi: string | null;
  periode: number | null;
  jabatan_kode: string | null;
  nama_jabatan: string | null;
  group_pendidikan: string | null;
  nama_pendidikan: string | null;
  lokasi_formasi: string | null;
  is_disabilitas: string | number | null;
  jumlah: number | null;
  usia_min: number | null;
  usia_max: number | null;
  jobdesc: string | null;
  penghasilan_min: number | null;
  penghasilan_max: number | null;
  is_butuh_str: string | number | null;
  persyaratan?: PersyaratanItem[] | null;
}

export interface FormasiBase {
  id: string;
  event_id: string | null;
  nama_event: string;
  rekrutmen_id: string | null;
  instansi: string;
  jenis_pengadaan: string | null;
  jenis_formasi: string;
  periode: number | null;
  jabatan_kode: string | null;
  nama_jabatan: string;
  group_pendidikan: string | null;
  nama_pendidikan: string;
  lokasi_formasi: string;
  is_disabilitas: string | null;
  jumlah: number;
  jumlah_jurusan: number;
  peluang_ratio: number;
  has_div_rpl: boolean;
  has_div_trpl: boolean;
  usia_min: number | null;
  usia_max: number | null;
  jobdesc: string | null;
  penghasilan_min: number | null;
  penghasilan_max: number | null;
  is_butuh_str: string | null;
}

export interface FormasiRecord extends FormasiBase {
  persyaratan: PersyaratanItem[];
  synced_at: string;
}

export interface CompactFormasiItem extends FormasiBase {
  persyaratan_keys: string[];
}

export interface FormasiSnapshot {
  version: 1;
  syncedAt: string;
  totalFetched: number;
  totalMatched: number;
  persyaratanDict: Record<string, PersyaratanItem>;
  items: CompactFormasiItem[];
}

export interface FormasiStats {
  total_formasi: number;
  total_kuota: number;
  total_instansi: number;
  total_jabatan: number;
  div_rpl_count: number;
  div_trpl_count: number;
  best_peluang: {
    id: string;
    instansi: string;
    nama_jabatan: string;
    lokasi_formasi: string;
    jumlah: number;
    jumlah_jurusan: number;
    peluang_ratio: number;
  } | null;
  by_jenis_formasi: Array<{ jenis_formasi: string; count: number; kuota: number }>;
  by_instansi: Array<{ instansi: string; count: number; kuota: number }>;
  by_jabatan: Array<{ nama_jabatan: string; count: number; kuota: number }>;
}

export type FormasiSort =
  | "peluang_desc"
  | "peluang_asc"
  | "kuota_desc"
  | "kuota_asc"
  | "jurusan_asc"
  | "gaji_desc"
  | "instansi"
  | "lokasi";

export interface FormasiQuery {
  q?: string;
  instansi?: string;
  jenis_formasi?: string;
  jabatan?: string;
  jurusan_variant?: "ALL" | "DIV_RPL" | "DIV_TRPL";
  sort?: FormasiSort;
}
