import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fetchAndBuildBknSnapshot } from "../lib/formasi";

const SNAPSHOT_PATH = resolve(import.meta.dir, "..", "..", "public", "data", "formasi.json");
const allowCached = process.argv.includes("--allow-cached");

async function main() {
  try {
    console.log("Mengambil data formasi dari BKN API untuk snapshot statis...");
    const snapshot = await fetchAndBuildBknSnapshot();
    const json = JSON.stringify(snapshot);
    mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
    writeFileSync(SNAPSHOT_PATH, json, "utf8");
    const sizeKb = (Buffer.byteLength(json, "utf8") / 1024).toFixed(1);
    console.log(
      `Snapshot tersimpan ke public/data/formasi.json (${snapshot.totalMatched} cocok dari ${snapshot.totalFetched} data, ${sizeKb} KB).`,
    );
  } catch (err) {
    if (allowCached && existsSync(SNAPSHOT_PATH)) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `Peringatan: gagal mengambil data live BKN (${msg}). Menggunakan snapshot existing di public/data/formasi.json.`,
      );
      return;
    }
    throw err;
  }
}

await main();
