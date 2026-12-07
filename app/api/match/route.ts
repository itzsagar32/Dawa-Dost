/**
 * app/api/match/route.ts — Matches extracted brand names to the dataset.
 *
 * Loads the Brotli-compressed dataset from data/ if not already configured,
 * then matches each brand using Fuse.js.
 *
 * Composition and price come ONLY from the dataset. Returns matched items
 * with datasetMatch, priceApprox, janAushadhi flag, and janAushadhi URL.
 */

import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import zlib from "zlib";

import { matchAll, configureMatchData } from "@/lib/matcher";

const dataDir = path.join(process.cwd(), "data");

// Track if data is loaded
let dataLoaded = false;

function loadMatcherDataOnce() {
  if (dataLoaded) return;
  dataLoaded = true;

  function readBr(filePath: string): any {
    if (!fs.existsSync(filePath)) return [];
    const buf = fs.readFileSync(filePath);
    try {
      return JSON.parse(zlib.brotliDecompressSync(buf).toString("utf8"));
    } catch {
      return JSON.parse(buf.toString("utf8"));
    }
  }

  try {
    const medicines = readBr(path.join(dataDir, "medicines.json.br"));
    const janaushadhi = readBr(path.join(dataDir, "janaushadhi.json.br"));
    const compositions = readBr(path.join(dataDir, "compositions.json.br"));

    const brandEntries = (medicines || []).map((m: any) => ({
      brand: m.brand,
      compositionKey: m.compositionKey,
      priceApprox: m.priceApprox,
      packSize: m.packSize,
    }));

    const janEntries = (janaushadhi || []).map((j: any) => ({
      brand: j.brand,
      compositionKey: j.compositionKey,
      priceApprox: j.priceApprox,
      packSize: j.packSize,
    }));

    configureMatchData({
      medicines: brandEntries,
      janaushadhi: janEntries,
      compositions,
    });
  } catch {
    // If data files are missing or import fails, keep empty matcher state.
  }
}

// Load data on module import (server-side)
loadMatcherDataOnce();

export async function POST(req: Request): Promise<NextResponse> {
  try {
    const body = await req.json();
    const lines: Array<{ brandName: string; strength?: string; dosageForm?: string }> =
      body?.medicines ?? [];

    if (!Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json({ error: "medicines array is required" }, { status: 400 });
    }

    const matches = matchAll(lines);
    return NextResponse.json({ matches });
  } catch (err) {
    return NextResponse.json(
      { error: "Matching failed. Please try again." },
      { status: 500 }
    );
  }
}