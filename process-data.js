const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const RAW_DIR = "./data/raw";
const OUT_DIR = "./data";
const MEDICINES_CSV = path.join(RAW_DIR, "A_Z_medicines_dataset_of_India.csv");
const JA_CSV = path.join(RAW_DIR, "janaushadhi.csv");

function parseCSVLine(line) {
  const fields = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      i++;
      let field = "";
      while (i < line.length) {
        if (line[i] === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') { field += '"'; i += 2; }
          else { i++; break; }
        } else { field += line[i]; i++; }
      }
      if (i < line.length && line[i] === ",") i++;
      fields.push(field);
    } else {
      let field = "";
      while (i < line.length && line[i] !== ",") { field += line[i]; i++; }
      if (i < line.length && line[i] === ",") i++;
      fields.push(field);
    }
  }
  return fields;
}

function parsePrice(raw) { if (!raw) return 0; const cleaned = String(raw).replace(/[^\d.]/g, ""); const val = parseFloat(cleaned); return isNaN(val) ? 0 : val; }

const FORM_RULES = [
  { keywords: ["tablet","tab","tabs"], form: "tablet" },
  { keywords: ["capsule","cap","caps"], form: "capsule" },
  { keywords: ["syrup","suspension","liq"], form: "syrup" },
  { keywords: ["injection","inj","ampoule","vial"], form: "injection" },
  { keywords: ["cream","ointment","gel"], form: "cream" },
  { keywords: ["drop"], form: "drops" },
];
function inferForm(text) {
  const t = text.toLowerCase();
  for (const {keywords, form} of FORM_RULES) {
    for (const kw of keywords) { if (t.includes(kw)) return form; }
  }
  return "unknown";
}
function parseCompositions(text) {
  if (!text) return [];
  const parts = text.split(/[+&]|(?:\s+and\s+)/i);
  const compositions = [];
  const seen = new Set();
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const m = trimmed.match(/([\d.]+)\s*(mg|g|mcg|µg|ug|ml|%)\b/i);
    if (!m) continue;
    const strengthValue = parseFloat(m[1]);
    const strengthUnit = m[2].toLowerCase();
    const before = trimmed.slice(0, m.index).trim();
    const salt = before.replace(/[()[\]\-,]/g, " ").split(/\s+/).filter(Boolean).filter(w => !["and","with","plus"].includes(w.toLowerCase())).map(w => w.toLowerCase()).join(" ").trim();
    if (!salt) continue;
    const key = salt + ":" + strengthValue + strengthUnit;
    if (seen.has(key)) continue;
    seen.add(key);
    compositions.push({ salt, strengthValue, strengthUnit });
  }
  return compositions;
}
function buildCompositionKey(compositions, form) {
  const parts = compositions.map(c => c.salt + ":" + c.strengthValue + c.strengthUnit).sort();
  return parts.join("+") + "|" + form;
}

function readCSV(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, "utf8");
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = parseCSVLine(lines[0]).map(h => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseCSVLine(line);
    const row = {};
    for (let j = 0; j < headers.length && j < values.length; j++) row[headers[j]] = values[j] ?? "";
    rows.push(row);
  }
  return rows;
}

const compositionMap = new Map();
function registerComposition(compositions, form, key) {
  if (compositionMap.has(key)) return;
  compositionMap.set(key, { salts: compositions.map(c => c.salt), strengths: compositions.map(c => c.strengthValue + c.strengthUnit), form });
}

function getRowValue(row, keys) { for (const k of keys) { if (row[k]) return row[k]; } return ""; }

const medicineRows = readCSV(MEDICINES_CSV);
console.log("Medicine CSV rows:", medicineRows.length);

const nameKeys = ["name","Brand","brand"];
const priceKeys = ["price","Price","MRP","mrp","price(₹)","price(₹)"];
const discKeys = ["Is_discontinued","Discontinued","discontinued"];
const packKeys = ["pack_size_label","Pack Size","pack size","unit size","unit_size"];
const comp1Keys = ["short_composition1","Composition1","composition1"];
const comp2Keys = ["short_composition2","Composition2","composition2"];

let totalSeen = 0, droppedMissing = 0, droppedDisc = 0, droppedDedup = 0;
const entries = [];

for (const row of medicineRows) {
  totalSeen++;
  const name = nameKeys.reduce((acc,k) => acc || (row[k]||""), "").trim();
  if (!name) continue;
  const discRaw = discKeys.reduce((acc,k) => acc || (row[k]||""), "").trim().toLowerCase();
  const discontinued = ["true","1","yes","y"].includes(discRaw);
  if (discontinued) { droppedDisc++; continue; }
  const price = parsePrice(priceKeys.reduce((acc,k) => acc || (row[k]||""), "") || "0");
  const packSize = packKeys.reduce((acc,k) => acc || (row[k]||""), "").trim();
  const comp1 = comp1Keys.reduce((acc,k) => acc || (row[k]||""), "");
  const comp2 = comp2Keys.reduce((acc,k) => acc || (row[k]||""), "");
  const compositions = [...parseCompositions(comp1), ...parseCompositions(comp2)];
  if (compositions.length === 0) { droppedMissing++; continue; }
  const form = inferForm(name + " " + packSize);
  const compositionKey = buildCompositionKey(compositions, form);
  registerComposition(compositions, form, compositionKey);
  entries.push({ brand: name, compositionKey, priceApprox: price, packSize: packSize || null });
}

console.log("Raw entries:", entries.length, "Total:", totalSeen, "Missing:", droppedMissing, "Disc:", droppedDisc);

// Dedup by (brand, compositionKey, packSize)
const seenSet = new Set();
const deduped = [];
for (const e of entries) {
  const key = e.brand.toLowerCase() + "|" + e.compositionKey + "|" + (e.packSize||"").toLowerCase();
  if (!seenSet.has(key)) {
    seenSet.add(key);
    deduped.push(e);
  } else { droppedDedup++; }
}
console.log("Deduped entries:", deduped.length, "Dedup dropped:", droppedDedup);

// Compositions table
const compJson = JSON.stringify(Object.fromEntries(compositionMap));
console.log("Unique compositions:", compositionMap.size);
console.log("Compositions JSON:", compJson.length, "bytes");

// Write un-compressed JSON
fs.writeFileSync(path.join(OUT_DIR, "medicines.json"), JSON.stringify(deduped));
fs.writeFileSync(path.join(OUT_DIR, "compositions.json"), compJson);

// Write Brotli compressed
function writeBr(fileName, dataStr) {
  const buf = zlib.brotliCompressSync(Buffer.from(dataStr));
  fs.writeFileSync(path.join(OUT_DIR, fileName), buf);
  return buf.length;
}

const medicinesBr = writeBr("medicines.json.br", JSON.stringify(deduped));
const compBr = writeBr("compositions.json.br", compJson);
const totalBr = medicinesBr + compBr;
console.log("Compressed sizes:");
console.log("  medicines.json.br:", medicinesBr, "bytes");
console.log("  compositions.json.br:", compBr, "bytes");
console.log("Total compressed:", totalBr, "bytes (", Math.round(totalBr/1024), " KB)");
console.log("Under 4 MB:", totalBr < 4 * 1024 * 1024);

// List output files
for (const f of fs.readdirSync(OUT_DIR)) {
  const fpath = path.join(OUT_DIR, f);
  const stat = fs.statSync(fpath);
  console.log(f + ":", stat.size, "bytes");
}

// Print some sample entries with prices
console.log("\nSample entries:");
for (let i = 0; i < Math.min(5, deduped.length); i++) {
  console.log(" ", deduped[i]);
}