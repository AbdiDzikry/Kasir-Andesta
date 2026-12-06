import fs from "fs";
import path from "path";

export const OLSHOP_ROOT = path.resolve(process.cwd(), "..");
export const INVENTORY_CSV_PATH = path.join(
  OLSHOP_ROOT,
  "2. Database & Inventaris",
  "Inventaris_Produk.csv"
);
export const HISTORY_TXT_PATH = path.join(
  OLSHOP_ROOT,
  "2. Database & Inventaris",
  "Riwayat_Perubahan.txt"
);
export const CATALOG_DIR = path.join(OLSHOP_ROOT, "1. Katalog Produk");
export const SALES_DIR = path.join(OLSHOP_ROOT, "3. Laporan Penjualan");
export const SALES_JSON_PATH = path.join(SALES_DIR, "penjualan.json");
export const SAMPLE_LOG_PATH = path.join(OLSHOP_ROOT, "log.txt");

export interface InventoryItem {
  sku: string;
  nama: string;
  modal: number;
  kemasan: number;
  hargaCoret: number;
  diskon: string;
  hargaJual: number;
  adminTokped: number;
  profitTokped: number;
  adminTikTok: number;
  profitTikTok: number;
  status: "Listing" | "Draft" | "Not Listing" | string;
  terakhirUpdate: string;
  stok: number;
}

export function readInventory(): InventoryItem[] {
  if (!fs.existsSync(INVENTORY_CSV_PATH)) return [];
  const raw = fs.readFileSync(INVENTORY_CSV_PATH, "utf-8");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [];

  return lines.slice(1).map((line) => {
    const cols = line.split(",");
    return {
      sku: (cols[0] || "").trim(),
      nama: (cols[1] || "").trim(),
      modal: Number(cols[2] || 0),
      kemasan: Number(cols[3] || 0),
      hargaCoret: Number(cols[4] || 0),
      diskon: (cols[5] || "0%").trim(),
      hargaJual: Number(cols[6] || 0),
      adminTokped: Number(cols[7] || 0),
      profitTokped: Number(cols[8] || 0),
      adminTikTok: Number(cols[9] || 0),
      profitTikTok: Number(cols[10] || 0),
      status: (cols[11] || "Draft").trim(),
      terakhirUpdate: (cols[12] || "").trim(),
      stok: cols[13] !== undefined && cols[13].trim() !== "" ? Number(cols[13]) : 10,
    };
  });
}

export function writeInventory(items: InventoryItem[], logNote?: string) {
  const header =
    "SKU,Nama Produk,Modal,Kemasan,Harga Coret,Diskon,Harga Jual,Admin Tokped,Profit Tokped,Admin TikTok,Profit TikTok,Status,Terakhir Update,Stok";
  const rows = items.map((i) =>
    [
      i.sku,
      i.nama.replace(/,/g, " "),
      i.modal,
      i.kemasan,
      i.hargaCoret,
      i.diskon,
      i.hargaJual,
      i.adminTokped,
      i.profitTokped,
      i.adminTikTok,
      i.profitTikTok,
      i.status,
      i.terakhirUpdate,
      i.stok ?? 10,
    ].join(",")
  );
  try {
    fs.writeFileSync(INVENTORY_CSV_PATH, [header, ...rows].join("\n"), "utf-8");

    if (logNote) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
        now.getDate()
      )} ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;
      const entry = `[${stamp}] | ${logNote}\n`;
      const existing = fs.existsSync(HISTORY_TXT_PATH)
        ? fs.readFileSync(HISTORY_TXT_PATH, "utf-8")
        : "";
      fs.writeFileSync(HISTORY_TXT_PATH, entry + existing, "utf-8");
    }
  } catch {
    // Read-only filesystem on Vercel; client persists via localStorage
  }
}

export interface AssetAudit {
  category: string;
  productFolder: string;
  relativeDir: string;
  displayImages: string[];
  rawImages: string[];
  videos: string[];
  hasInfoFile: boolean;
  infoText: string;
  namingIssues: string[];
  isComplete5Images: boolean;
}

export function auditCatalogAssets(): AssetAudit[] {
  if (!fs.existsSync(CATALOG_DIR)) return [];
  const results: AssetAudit[] = [];

  function scanProductDir(category: string, dirPath: string, folderName: string) {
    const asetDir = path.join(dirPath, "Aset Gambar");
    const mentahDir = path.join(dirPath, "Gambar Mentah");
    const infoPath = path.join(dirPath, "Informasi_Produk.txt");
    const hasInfoFile = fs.existsSync(infoPath);
    const infoText = hasInfoFile ? fs.readFileSync(infoPath, "utf-8") : "";

    const asetFiles = fs.existsSync(asetDir) ? fs.readdirSync(asetDir) : [];
    const rawImages = fs.existsSync(mentahDir)
      ? fs.readdirSync(mentahDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
      : [];

    const displayImages = asetFiles.filter((f) =>
      /\.(png|jpe?g|webp)$/i.test(f)
    );
    const videos = asetFiles.filter((f) => /\.(mp4|mov|webm)$/i.test(f));
    const namingIssues = displayImages.filter(
      (f) => !/_Display_0[1-5]\./i.test(f)
    );

    results.push({
      category,
      productFolder: folderName,
      relativeDir: path.relative(CATALOG_DIR, dirPath),
      displayImages,
      rawImages,
      videos,
      hasInfoFile,
      infoText,
      namingIssues,
      isComplete5Images: displayImages.length >= 5,
    });
  }

  const topDirs = fs
    .readdirSync(CATALOG_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory());

  for (const dir of topDirs) {
    const fullPath = path.join(CATALOG_DIR, dir.name);
    const subDirs = fs
      .readdirSync(fullPath, { withFileTypes: true })
      .filter((d) => d.isDirectory());

    const hasDirectAset = subDirs.some((d) => d.name === "Aset Gambar");
    if (hasDirectAset) {
      scanProductDir(dir.name, fullPath, dir.name);
    } else {
      for (const sub of subDirs) {
        scanProductDir(dir.name, path.join(fullPath, sub.name), sub.name);
      }
    }
  }

  return results;
}

export interface SalesRecord {
  id: string;
  orderId: string;
  orderDate: string;
  platform: string;
  subtotalAfterDiscount: number;
  subtotalBeforeDiscount: number;
  sellerDiscount: number;
  totalFees: number;
  platformCommission: number;
  dynamicCommission: number;
  logisticsServiceFee: number;
  orderProcessingFee: number;
  netSettlement: number;
  createdAt: string;
}

function parseRupiah(val: string): number {
  const cleaned = val.replace(/[^0-9-]/g, "");
  return Number(cleaned || 0);
}

export function parseTikTokSettlement(text: string): SalesRecord {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const getNextVal = (label: string): string => {
    const idx = lines.findIndex((l) =>
      l.toLowerCase().includes(label.toLowerCase())
    );
    if (idx === -1) return "";
    for (let i = idx + 1; i < lines.length; i++) {
      if (lines[i].startsWith("Rp") || /^\d{2}\/\d{2}\/\d{4}$/.test(lines[i]) || /^\d{10,}$/.test(lines[i])) {
        return lines[i];
      }
      if (lines[i] && !lines[i].startsWith("(") && !lines[i].startsWith(")")) {
        return lines[i];
      }
    }
    return "";
  };

  const orderId = getNextVal("ID pesanan/penyesuaian") || `ORD-${Date.now()}`;
  const orderDate = getNextVal("Tanggal pemesanan") || "-";
  const platform = getNextVal("Dipesan dari") || "TikTok Shop";

  const subtotalAfterDiscount = parseRupiah(
    getNextVal("Subtotal setelah diskon penjual") || getNextVal("Total Pendapatan")
  );
  const subtotalBeforeDiscount = parseRupiah(
    getNextVal("Subtotal sebelum diskon")
  );
  const sellerDiscount = Math.abs(parseRupiah(getNextVal("Diskon penjual")));
  const totalFees = Math.abs(parseRupiah(getNextVal("Total Biaya")));
  const platformCommission = Math.abs(
    parseRupiah(getNextVal("Biaya komisi platform"))
  );
  const dynamicCommission = Math.abs(parseRupiah(getNextVal("Komisi dinamis")));
  const logisticsServiceFee = Math.abs(
    parseRupiah(getNextVal("Biaya layanan logistik"))
  );
  const orderProcessingFee = Math.abs(
    parseRupiah(getNextVal("Biaya pemrosesan pesanan"))
  );
  const netSettlement = parseRupiah(
    getNextVal("Jumlah penyelesaian pembayaran")
  );

  return {
    id: `${orderId}-${Date.now()}`,
    orderId,
    orderDate,
    platform,
    subtotalAfterDiscount,
    subtotalBeforeDiscount,
    sellerDiscount,
    totalFees,
    platformCommission,
    dynamicCommission,
    logisticsServiceFee,
    orderProcessingFee,
    netSettlement,
    createdAt: new Date().toISOString(),
  };
}

export function readSales(): SalesRecord[] {
  if (!fs.existsSync(SALES_JSON_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(SALES_JSON_PATH, "utf-8"));
  } catch {
    return [];
  }
}

export function saveSale(record: SalesRecord): SalesRecord[] {
  if (!fs.existsSync(SALES_DIR)) {
    fs.mkdirSync(SALES_DIR, { recursive: true });
  }
  const current = readSales();
  const updated = [record, ...current];
  fs.writeFileSync(SALES_JSON_PATH, JSON.stringify(updated, null, 2), "utf-8");
  return updated;
}
