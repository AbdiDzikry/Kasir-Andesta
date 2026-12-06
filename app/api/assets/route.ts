import { NextResponse } from "next/server";
import { auditCatalogAssets } from "@/lib/olshop";

export async function GET() {
  const assets = auditCatalogAssets();
  return NextResponse.json({ assets });
}
