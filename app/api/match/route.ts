/**
 * app/api/match/route.ts — STUB.
 *
 * Matches extracted brand names to the dataset using lib/matcher.
 * Composition and price come ONLY from the dataset. Returns stub JSON.
 */

import { NextResponse } from "next/server";
import { matchAll } from "@/lib/matcher";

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
