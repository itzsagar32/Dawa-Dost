/**
 * tests/setup.ts — configure matcher data from the .br files before tests run.
 */
import { configureMatchData } from "@/lib/matcher";
import "@testing-library/jest-dom/vitest";
import fs from "fs";
import path from "path";
import zlib from "zlib";

function readJson(file: string): any {
  const buf = fs.readFileSync(file);
  try {
    return JSON.parse(zlib.brotliDecompressSync(buf).toString("utf8"));
  } catch {
    return JSON.parse(buf.toString("utf8"));
  }
}

const dataDir = path.join(process.cwd(), "data");

let medicines: any[] = [];
let ja: any[] = [];
let compositions: Record<string, any> = {};

try {
  medicines = readJson(path.join(dataDir, "medicines.json.br"));
} catch {
  try { medicines = JSON.parse(fs.readFileSync(path.join(dataDir, "medicines.json"), "utf8")); } catch {}
}

try {
  ja = readJson(path.join(dataDir, "janaushadhi.json.br"));
} catch {
  try { ja = JSON.parse(fs.readFileSync(path.join(dataDir, "janaushadhi.json"), "utf8")); } catch {}
}

try {
  compositions = readJson(path.join(dataDir, "compositions.json.br"));
} catch {
  try { compositions = JSON.parse(fs.readFileSync(path.join(dataDir, "compositions.json"), "utf8")); } catch {}
}

configureMatchData({
  medicines,
  janaushadhi: ja,
  compositions,
});