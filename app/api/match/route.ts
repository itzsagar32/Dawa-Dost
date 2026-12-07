/**
 * app/api/match/route.ts — Matches extracted brand names to the dataset.
 *
 * Loads the Brotli-compressed dataset from data/ using lib/data-loader,
 * configures the matcher with that data, then matches each brand.
 *
 * Composition and price come ONLY from the dataset. Returns matched items
 * with datasetMatch, priceApprox, janAushadhi flag, and janAushadhi URL.
 */

import { NextResponse } from "next/server";

import { matchAll, configureMatchData } from "@/lib/matcher";
import { loadData } from "@/lib/data-loader";

// Track if data is configured
let dataConfigured = false;

async function configureData() {
  if (dataConfigured) return;
  try {
    const data = await loadData();
    
    // Convert the compact data format to the format configureMatchData expects
    // The loader's data already has the right shape for BrandEntry
    configureMatchData({
      medicines: data.medicines,
      janaushadhi: data.janaushadhi,
      compositions: data.compositions,
    });
    dataConfigured = true;
  } catch {
    // If data loading fails, matcher stays unconfigured
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  try {
    // Ensure data is loaded
    await configureData();
    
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