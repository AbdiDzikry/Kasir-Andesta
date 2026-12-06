import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { CATALOG_DIR, auditCatalogAssets } from "@/lib/olshop";

export async function POST(req: Request) {
  const { relativeDir, skuPrefix } = (await req.json()) as {
    relativeDir: string;
    skuPrefix: string;
  };

  if (!relativeDir || !skuPrefix) {
    return NextResponse.json(
      { error: "relativeDir and skuPrefix are required" },
      { status: 400 }
    );
  }

  const targetDir = path.resolve(CATALOG_DIR, relativeDir, "Aset Gambar");
  if (!targetDir.startsWith(CATALOG_DIR) || !fs.existsSync(targetDir)) {
    return NextResponse.json({ error: "Invalid directory" }, { status: 400 });
  }

  const files = fs
    .readdirSync(targetDir)
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .sort();

  const cleanPrefix = skuPrefix.replace(/[^a-zA-Z0-9_-]/g, "");
  files.forEach((file, idx) => {
    const ext = path.extname(file);
    const num = String(idx + 1).padStart(2, "0");
    const newName = `${cleanPrefix}_Display_${num}${ext}`;
    if (file !== newName) {
      fs.renameSync(path.join(targetDir, file), path.join(targetDir, newName));
    }
  });

  const assets = auditCatalogAssets();
  return NextResponse.json({ assets });
}
