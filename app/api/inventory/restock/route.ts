import { NextResponse } from "next/server";
import { readInventory, writeInventory } from "@/lib/olshop";

export async function POST(req: Request) {
  const { sku, qty, newModal } = (await req.json()) as {
    sku: string;
    qty: number;
    newModal?: number;
  };

  if (!sku || !qty || qty <= 0) {
    return NextResponse.json(
      { error: "SKU dan jumlah restock (> 0) wajib diisi" },
      { status: 400 }
    );
  }

  const items = readInventory();
  const idx = items.findIndex((i) => i.sku === sku);
  if (idx === -1) {
    return NextResponse.json({ error: "SKU tidak ditemukan" }, { status: 404 });
  }

  const item = items[idx];
  const modal = newModal && newModal > 0 ? newModal : item.modal;
  const adminTikTok =
    item.hargaJual > 0 ? Math.round(item.hargaJual * 0.2681 + 1250) : item.adminTikTok;
  const profitTikTok =
    item.hargaJual > 0 ? item.hargaJual - adminTikTok - modal - item.kemasan : item.profitTikTok;
  const adminTokped =
    item.hargaJual > 0 ? Math.round(item.hargaJual * 0.065) : item.adminTokped;
  const profitTokped =
    item.hargaJual > 0 ? item.hargaJual - adminTokped - modal - item.kemasan : item.profitTokped;

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())} WIB`;

  items[idx] = {
    ...item,
    modal,
    stok: (item.stok ?? 0) + qty,
    adminTikTok,
    profitTikTok,
    adminTokped,
    profitTokped,
    terakhirUpdate: stamp,
  };

  writeInventory(
    items,
    `${sku} | Restock +${qty} pcs (Stok: ${items[idx].stok}, Modal: ${modal})`
  );

  return NextResponse.json({ item: items[idx], items });
}
