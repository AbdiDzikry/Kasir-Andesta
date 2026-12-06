import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { CATALOG_DIR } from "@/lib/olshop";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rel = searchParams.get("path") || "";
  const fullPath = path.resolve(CATALOG_DIR, rel);

  if (!fullPath.startsWith(CATALOG_DIR) || !fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mime =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
      ? "image/webp"
      : "image/jpeg";

  const buf = fs.readFileSync(fullPath);
  return new NextResponse(buf, {
    headers: { "Content-Type": mime, "Cache-Control": "public, max-age=3600" },
  });
}
