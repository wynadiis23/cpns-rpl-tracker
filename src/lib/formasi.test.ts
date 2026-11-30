import { describe, expect, test } from "bun:test";
import type { BknFormasiRaw, PersyaratanItem } from "../types";
import {
  analyzeDivRplTokens,
  buildCompactSnapshot,
  computeFormasiStats,
  filterAndSortFormasi,
  hydrateSnapshot,
  isTargetFormasi,
} from "./formasi";

function makeReq(id: string, nama: string): PersyaratanItem {
  return {
    id,
    nama,
    mandatory: 1,
    jenis_formasi_id: null,
    jenis_formasi_nama: null,
    jabatan_id: null,
    lokasi_formasi_id: null,
  };
}

function makeSample(overrides: Partial<BknFormasiRaw> = {}): BknFormasiRaw {
  return {
    id: "id-1",
    event_id: "ev-1",
    nama_event: "Seleksi CASN Nasional 2026",
    rekrutmen_id: "rek-1",
    instansi: "Kepolisian Negara",
    jenis_pengadaan: "CPNS",
    jenis_formasi: "UMUM",
    periode: 1,
    jabatan_kode: "JF0010504",
    nama_jabatan: "Pranata Komputer Ahli Pertama",
    group_pendidikan: "Diploma IV | S-1/Sarjana",
    nama_pendidikan: "D-IV REKAYASA PERANGKAT LUNAK | S-1 SISTEM INFORMASI",
    lokasi_formasi: "POLDA PAPUA TENGAH",
    is_disabilitas: null,
    jumlah: 2,
    usia_min: 18,
    usia_max: 35,
    jobdesc: "Mengembangkan aplikasi",
    penghasilan_min: 5500000,
    penghasilan_max: 7500000,
    is_butuh_str: null,
    persyaratan: [makeReq("req-1", "Scan KTP")],
    ...overrides,
  };
}

describe("isTargetFormasi and token analysis", () => {
  test("matches both D-IV Rekayasa Perangkat Lunak and D-IV Teknologi Rekayasa Perangkat Lunak", () => {
    expect(isTargetFormasi(makeSample())).toBe(true);
    expect(
      isTargetFormasi(
        makeSample({
          instansi: "Badan Gizi Nasional",
          nama_pendidikan: "D-IV TEKNOLOGI REKAYASA PERANGKAT LUNAK | S-1 INFORMATIKA",
        }),
      ),
    ).toBe(true);

    const analysis = analyzeDivRplTokens(
      "D-IV REKAYASA PERANGKAT LUNAK | D-IV TEKNOLOGI REKAYASA PERANGKAT LUNAK | S-1 INFORMATIKA",
    );
    expect(analysis.hasDivRpl).toBe(true);
    expect(analysis.hasDivTrpl).toBe(true);
    expect(analysis.jumlahJurusan).toBe(3);
  });

  test("excludes non-national events and non-D-IV RPL majors", () => {
    expect(
      isTargetFormasi(makeSample({ nama_event: "Seleksi CASN Sekolah Rakyat 2026" })),
    ).toBe(false);
    expect(
      isTargetFormasi(
        makeSample({ nama_pendidikan: "S-1 REKAYASA PERANGKAT LUNAK | D-IV TEKNIK KOMPUTER" }),
      ),
    ).toBe(false);
    expect(
      isTargetFormasi(
        makeSample({ nama_pendidikan: "D-III REKAYASA PERANGKAT LUNAK | SMK REKAYASA PERANGKAT LUNAK" }),
      ),
    ).toBe(false);
  });
});

describe("Compact snapshot, hydration, filtering, and stats", () => {
  test("deduplicates persyaratan, hydrates records, computes stats and sorts by peluang", () => {
    const sharedReq = makeReq("shared-1", "Transkrip nilai asli");
    const rows = [
      makeSample({
        id: "1",
        instansi: "Kepolisian Negara",
        lokasi_formasi: "POLDA BALI",
        jumlah: 1,
        nama_pendidikan: "D-IV REKAYASA PERANGKAT LUNAK | S-1 TI | S-1 SI | S-1 IF | S-1 TK",
        persyaratan: [sharedReq],
      }),
      makeSample({
        id: "2",
        instansi: "Badan Gizi Nasional",
        lokasi_formasi: "Pusat Data",
        jumlah: 18,
        jenis_formasi: "UMUM",
        nama_pendidikan: "D-IV TEKNOLOGI REKAYASA PERANGKAT LUNAK | S-1 TI | S-1 SI",
        persyaratan: [sharedReq, makeReq("uniq-2", "SKCK")],
      }),
      makeSample({
        id: "3",
        instansi: "Kementerian Kehutanan",
        lokasi_formasi: "Setjen",
        jumlah: 1,
        jenis_formasi: "LULUSAN TERBAIK",
        nama_pendidikan:
          "D-IV TEKNOLOGI REKAYASA PERANGKAT LUNAK | S-1 A | S-1 B | S-1 C | S-1 D | S-1 E | S-1 F | S-1 G | S-1 H | S-1 I",
        persyaratan: [sharedReq],
      }),
    ];

    const snapshot = buildCompactSnapshot(rows, 500, "2026-11-30T05:00:00.000Z");
    expect(Object.keys(snapshot.persyaratanDict)).toHaveLength(2);
    expect(snapshot.totalFetched).toBe(500);
    expect(snapshot.totalMatched).toBe(3);

    const hydrated = hydrateSnapshot(snapshot);
    expect(hydrated[1]?.persyaratan).toHaveLength(2);

    const stats = computeFormasiStats(hydrated);
    expect(stats.total_formasi).toBe(3);
    expect(stats.total_kuota).toBe(20);
    expect(stats.total_instansi).toBe(3);
    expect(stats.div_rpl_count).toBe(1);
    expect(stats.div_trpl_count).toBe(2);
    expect(stats.best_peluang?.id).toBe("2");
    expect(stats.best_peluang?.peluang_ratio).toBe(6);

    const byPeluang = filterAndSortFormasi(hydrated, { sort: "peluang_desc" });
    expect(byPeluang.map((r) => r.id)).toEqual(["2", "1", "3"]);

    const exactDivRpl = filterAndSortFormasi(hydrated, { jurusan_variant: "DIV_RPL" });
    expect(exactDivRpl).toHaveLength(1);
    expect(exactDivRpl[0]?.id).toBe("1");
  });
});
