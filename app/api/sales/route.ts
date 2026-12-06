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
  const body = (await req.json()) as {
    rawText?: string;
    csvText?: string;
    imageBase64?: string;
    imageMimeType?: string;
  };

  if (body.csvText && body.csvText.trim()) {
    const lines = body.csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const dataLines = lines.length > 1 && lines[0].toLowerCase().includes("order") ? lines.slice(1) : lines;
    let latestSales = readSales();
    let imported = 0;

    for (const line of dataLines) {
      const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      if (cols.length < 3) continue;
      const subtotal = Number(cols[3]?.replace(/[^0-9-]/g, "") || 0);
      const fees = Math.abs(Number(cols[4]?.replace(/[^0-9-]/g, "") || 0));
      const net = Number(cols[5]?.replace(/[^0-9-]/g, "") || subtotal - fees);
      latestSales = saveSale({
        id: `${cols[0]}-${Date.now()}-${imported}`,
        orderId: cols[0] || `CSV-${Date.now()}`,
        orderDate: cols[1] || "-",
        platform: cols[2] || "TikTok Shop",
        subtotalAfterDiscount: subtotal,
        subtotalBeforeDiscount: subtotal,
        sellerDiscount: 0,
        totalFees: fees,
        platformCommission: 0,
        dynamicCommission: 0,
        logisticsServiceFee: 0,
        orderProcessingFee: 0,
        netSettlement: net,
        createdAt: new Date().toISOString(),
      });
      imported++;
    }
    return NextResponse.json({ imported, sales: latestSales });
  }

  if (!body.rawText?.trim() && !body.imageBase64) {
    return NextResponse.json(
      { error: "Teks settlement atau gambar tidak boleh kosong" },
      { status: 400 }
    );
  }

  let parsed = parseTikTokSettlement(body.rawText || "");
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
        {
          text: `Ekstrak data rincian pembayaran online shop berikut (bisa dari TikTok Shop, Tokopedia, Shopee, dll) menjadi JSON dengan key persis:
{"orderId": string, "orderDate": string, "platform": string, "subtotalAfterDiscount": number, "totalFees": number, "logisticsServiceFee": number, "netSettlement": number}
Pastikan semua angka berupa integer positif (tanpa Rp atau titik). Jika tidak ada, isi 0 atau "-".${
            body.rawText ? `\n\nTeks:\n${body.rawText}` : ""
          }`,
        },
      ];
      if (body.imageBase64) {
        parts.push({
          inlineData: {
            mimeType: body.imageMimeType || "image/png",
            data: body.imageBase64,
          },
        });
      }

      const aiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            generationConfig: { responseMimeType: "application/json" },
            contents: [{ role: "user", parts }],
          }),
        }
      );
      if (aiRes.ok) {
        const aiData = await aiRes.json();
        const jsonText = aiData.candidates?.[0]?.content?.parts?.[0]?.text;
        if (jsonText) {
          const obj = JSON.parse(jsonText);
          parsed = {
            ...parsed,
            orderId: obj.orderId || parsed.orderId,
            orderDate: obj.orderDate || parsed.orderDate,
            platform: obj.platform || parsed.platform,
            subtotalAfterDiscount: Number(obj.subtotalAfterDiscount ?? parsed.subtotalAfterDiscount),
            totalFees: Math.abs(Number(obj.totalFees ?? parsed.totalFees)),
            logisticsServiceFee: Math.abs(Number(obj.logisticsServiceFee ?? parsed.logisticsServiceFee)),
            netSettlement: Number(obj.netSettlement ?? parsed.netSettlement),
          };
        }
      }
    } catch {
      // Fallback to standard parser
    }
  }

  const sales = saveSale(parsed);
  return NextResponse.json({ record: parsed, sales });
}
