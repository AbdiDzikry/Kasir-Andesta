import { NextResponse } from "next/server";
import { readInventory, writeInventory, InventoryItem } from "@/lib/olshop";

export async function GET() {
  const items = readInventory();
  return NextResponse.json({ items });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as Partial<InventoryItem> & { sku: string };
  if (!body.sku) {
    return NextResponse.json({ error: "SKU is required" }, { status: 400 });
  }

  const items = readInventory();
  const idx = items.findIndex((i) => i.sku === body.sku);
  if (idx === -1) {
    return NextResponse.json({ error: "SKU not found" }, { status: 404 });
  }

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())} WIB`;

  items[idx] = {
    ...items[idx],
    ...body,
    terakhirUpdate: stamp,
  };

  writeInventory(
    items,
    `${body.sku} | Update data via Seller Dashboard (Status: ${items[idx].status}, Harga Jual: ${items[idx].hargaJual}, Stok: ${items[idx].stok})`
  );

  return NextResponse.json({ item: items[idx], items });
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<InventoryItem>;
  if (!body.sku || !body.nama) {
    return NextResponse.json(
      { error: "SKU dan Nama Produk wajib diisi" },
      { status: 400 }
    );
  }

  const items = readInventory();
  if (items.some((i) => i.sku.toLowerCase() === body.sku!.toLowerCase())) {
    return NextResponse.json(
      { error: "SKU sudah ada di inventaris" },
      { status: 400 }
    );
  }

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())} WIB`;

  const modal = Number(body.modal || 0);
  const kemasan = Number(body.kemasan || 0);
  const hargaJual = Number(body.hargaJual || 0);
  const hargaCoret = Number(body.hargaCoret || 0);
  const adminTikTok = hargaJual > 0 ? Math.round(hargaJual * 0.2681 + 1250) : 0;
  const profitTikTok = hargaJual > 0 ? hargaJual - adminTikTok - modal - kemasan : 0;
  const adminTokped = hargaJual > 0 ? Math.round(hargaJual * 0.065) : 0;
  const profitTokped = hargaJual > 0 ? hargaJual - adminTokped - modal - kemasan : 0;

  const newItem: InventoryItem = {
    sku: body.sku.trim().toUpperCase(),
    nama: body.nama.trim(),
    modal,
    kemasan,
    hargaCoret,
    diskon: body.diskon || "80%",
    hargaJual,
    adminTokped,
    profitTokped,
    adminTikTok,
    profitTikTok,
    status: body.status || "Draft",
    terakhirUpdate: stamp,
    stok: Number(body.stok ?? 10),
  };

  const updated = [newItem, ...items];
  writeInventory(updated, `${newItem.sku} | Produk baru ditambahkan (${newItem.nama})`);
  return NextResponse.json({ item: newItem, items: updated });
}
