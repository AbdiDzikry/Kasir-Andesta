import { NextResponse } from "next/server";
import fs from "fs";
import {
  readSales,
  saveSale,
  parseTikTokSettlement,
  SAMPLE_LOG_PATH,
} from "@/lib/olshop";

export async function GET() {
  const sales = readSales();
  const sampleLog = fs.existsSync(SAMPLE_LOG_PATH)
    ? fs.readFileSync(SAMPLE_LOG_PATH, "utf-8")
    : "";
  return NextResponse.json({ sales, sampleLog });
}

export async function POST(req: Request) {
  const { rawText } = (await req.json()) as { rawText: string };
  if (!rawText || !rawText.trim()) {
    return NextResponse.json(
      { error: "Teks settlement tidak boleh kosong" },
      { status: 400 }
    );
  }
  const parsed = parseTikTokSettlement(rawText);
  const sales = saveSale(parsed);
  return NextResponse.json({ record: parsed, sales });
}
