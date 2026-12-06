import { NextResponse } from "next/server";
import { readInventory, readSales } from "@/lib/olshop";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY belum diatur di .env.local" },
      { status: 500 }
    );
  }

  const { prompt } = (await req.json()) as { prompt: string };
  if (!prompt || !prompt.trim()) {
    return NextResponse.json({ error: "Pertanyaan kosong" }, { status: 400 });
  }

  const inventory = readInventory();
  const sales = readSales();

  const systemContext = `Kamu adalah Asisten AI Toko Online Perabotan (OLSHOP Seller Command Center).
ATURAN JAWABAN:
1. Jawablah SANGAT SINGKAT, padat, dan to the point (maksimal 3-4 poin atau 2-3 kalimat pendek).
2. DILARANG menggunakan format Markdown (jangan pakai tanda bintang ** atau *, tanda pagar #, atau backtick). Gunakan teks biasa dan strip (-) untuk daftar.
Berikut ringkasan data toko saat ini:
- Total Produk: ${inventory.length} SKU
- Daftar Produk (SKU | Nama | Modal | Harga Jual | Profit TikTok | Stok | Status):
${inventory
  .map(
    (i) =>
      `${i.sku} | ${i.nama} | Modal: Rp${i.modal} | Jual: Rp${i.hargaJual} | Profit TikTok: Rp${i.profitTikTok} | Stok: ${i.stok} | ${i.status}`
  )
  .join("\n")}
- Total Transaksi Penjualan Tersimpan: ${sales.length}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemContext}\n\nPertanyaan Penjual:\n${prompt}` }],
          },
        ],
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json(
      { error: data.error?.message || "Gagal menghubungi Gemini API" },
      { status: 500 }
    );
  }

  const rawReply =
    data.candidates?.[0]?.content?.parts?.[0]?.text ||
    "Maaf, tidak ada jawaban dari AI.";
  const reply = rawReply
    .replace(/\*\*/g, "")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/\*/g, "");

  return NextResponse.json({ reply });
}
