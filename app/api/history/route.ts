import { NextResponse } from "next/server";
import fs from "fs";
import { HISTORY_TXT_PATH } from "@/lib/olshop";

export async function GET() {
  const content = fs.existsSync(HISTORY_TXT_PATH)
    ? fs.readFileSync(HISTORY_TXT_PATH, "utf-8")
    : "";
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return NextResponse.json({ lines });
}
