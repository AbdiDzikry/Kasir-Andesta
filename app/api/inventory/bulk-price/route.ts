import { NextResponse } from "next/server";
import { readInventory, writeInventory } from "@/lib/olshop";

export async function POST(req: Request) {
  const {
    kemasan = 2500,
    targetProfit = 10000,
    diskon = 80,
    includeLogistics = true,
  } = (await req.json()) as {
    kemasan?: number;
    targetProfit?: number;
    diskon?: number;
    includeLogistics?: boolean;
  };

  const items = readInventory();
  const tiktokPct = includeLogistics ? 0.2681 : 0.18;
  const divisor = 1 - tiktokPct;
  const diskonDec = Math.min(99, Math.max(0, diskon)) / 100;

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())} WIB`;

  let updatedCount = 0;
  const updated = items.map((item) => {
    if (item.status !== "Not Listing" || item.modal <= 0) return item;
    updatedCount++;
    const hargaJual = Math.round(
      (item.modal + kemasan + targetProfit + 1250) / divisor
    );
    const hargaCoret =
      diskonDec < 1 ? Math.round(hargaJual / (1 - diskonDec)) : hargaJual;
    const adminTikTok = Math.round(hargaJual * tiktokPct + 1250);
    const profitTikTok = hargaJual - adminTikTok - item.modal - kemasan;
    const adminTokped = Math.round(hargaJual * 0.065);
    const profitTokped = hargaJual - adminTokped - item.modal - kemasan;

    return {
      ...item,
      kemasan,
      hargaJual,
      hargaCoret,
      diskon: `${diskon}%`,
      adminTikTok,
      profitTikTok,
      adminTokped,
      profitTokped,
      status: "Draft",
      terakhirUpdate: stamp,
    };
  });

  if (updatedCount > 0) {
    writeInventory(
      updated,
      `BULK | Hitung harga otomatis untuk ${updatedCount} SKU Not Listing -> Draft (Profit target: ${targetProfit})`
    );
  }

  return NextResponse.json({ updatedCount, items: updated });
}
