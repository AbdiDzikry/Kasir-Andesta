"use client";

import React, { useEffect, useMemo, useState } from "react";

interface InventoryItem {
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
  status: string;
  terakhirUpdate: string;
  stok: number;
}

interface AssetAudit {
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

interface SalesRecord {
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

const rp = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

export default function SellerDashboard() {
  const [tab, setTab] = useState<"inventory" | "calculator" | "assets" | "sales" | "prompt">("inventory");

  // Inventory state
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const [newSku, setNewSku] = useState({
    sku: "",
    nama: "",
    modal: 0,
    kemasan: 2500,
    hargaJual: 0,
    stok: 10,
    status: "Draft",
  });
  const [showHistory, setShowHistory] = useState(false);
  const [historyLines, setHistoryLines] = useState<string[]>([]);

  // Bundling state
  const [bundleSkus, setBundleSkus] = useState<string[]>([]);
  const [bundleTargetProfit, setBundleTargetProfit] = useState(15000);

  // Calculator state
  const [calcModal, setCalcModal] = useState(30000);
  const [calcKemasan, setCalcKemasan] = useState(2500);
  const [calcTargetProfit, setCalcTargetProfit] = useState(10000);
  const [calcDiskon, setCalcDiskon] = useState(80);
  const [includeLogisticsFee, setIncludeLogisticsFee] = useState(true);

  // Assets state
  const [assets, setAssets] = useState<AssetAudit[]>([]);
  const [previewAsset, setPreviewAsset] = useState<AssetAudit | null>(null);

  // Sales state
  const [sales, setSales] = useState<SalesRecord[]>([]);
  const [sampleLog, setSampleLog] = useState("");
  const [rawSettlement, setRawSettlement] = useState("");
  const [salesMsg, setSalesMsg] = useState("");

  // Prompt state
  const [promptText, setPromptText] = useState("");
  const [selectedPromptSku, setSelectedPromptSku] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    fetch("/api/inventory")
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));
    fetch("/api/assets")
      .then((r) => r.json())
      .then((d) => setAssets(d.assets || []));
    fetch("/api/sales")
      .then((r) => r.json())
      .then((d) => {
        setSales(d.sales || []);
        setSampleLog(d.sampleLog || "");
      });
    fetch("/api/prompt")
      .then((r) => r.json())
      .then((d) => setPromptText(d.content || ""));
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      const matchStatus = statusFilter === "ALL" || i.status === statusFilter;
      const q = search.toLowerCase();
      const matchSearch =
        !q || i.sku.toLowerCase().includes(q) || i.nama.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [items, search, statusFilter]);

  const counts = useMemo(() => {
    return {
      total: items.length,
      listing: items.filter((i) => i.status === "Listing").length,
      draft: items.filter((i) => i.status === "Draft").length,
      notListing: items.filter((i) => i.status === "Not Listing").length,
    };
  }, [items]);

  // Calculator math
  const calcResult = useMemo(() => {
    const tiktokPct = includeLogisticsFee ? 0.2681 : 0.18;
    const divisor = 1 - tiktokPct;
    const hargaJual = (calcModal + calcKemasan + calcTargetProfit + 1250) / divisor;
    const diskonDecimal = Math.min(99, Math.max(0, calcDiskon)) / 100;
    const hargaCoret = diskonDecimal < 1 ? hargaJual / (1 - diskonDecimal) : hargaJual;
    const adminTikTok = hargaJual * tiktokPct + 1250;
    const profitTikTok = hargaJual - adminTikTok - calcModal - calcKemasan;
    const adminTokped = hargaJual * 0.065;
    const profitTokped = hargaJual - adminTokped - calcModal - calcKemasan;
    return {
      hargaJual,
      hargaCoret,
      adminTikTok,
      profitTikTok,
      adminTokped,
      profitTokped,
      tiktokPct: (tiktokPct * 100).toFixed(2),
    };
  }, [calcModal, calcKemasan, calcTargetProfit, calcDiskon, includeLogisticsFee]);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const res = await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing),
    });
    const data = await res.json();
    if (data.items) setItems(data.items);
    setSaving(false);
    setEditing(null);
  }

  async function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    if (!rawSettlement.trim()) return;
    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText: rawSettlement }),
    });
    const data = await res.json();
    if (data.sales) {
      setSales(data.sales);
      setRawSettlement("");
      setSalesMsg(`Pesanan ${data.record.orderId} berhasil disimpan ke 3. Laporan Penjualan/penjualan.json`);
      setTimeout(() => setSalesMsg(""), 4000);
    }
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  }

  async function handleBulkPrice() {
    const res = await fetch("/api/inventory/bulk-price", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kemasan: 2500,
        targetProfit: 10000,
        diskon: 80,
        includeLogistics: true,
      }),
    });
    const data = await res.json();
    if (data.items) setItems(data.items);
    showToast(`${data.updatedCount} SKU Not Listing berhasil dihitung & dipindah ke Draft!`);
  }

  async function handleRenameAssets(a: AssetAudit) {
    const defaultPrefix = a.productFolder.split(" ")[0].replace(/[^a-zA-Z0-9-]/g, "");
    const skuPrefix = window.prompt(
      `Masukkan prefix SKU untuk ${a.productFolder} (contoh: GTB-120, GTB-060, GLS-03):`,
      defaultPrefix
    );
    if (!skuPrefix) return;
    const res = await fetch("/api/assets/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relativeDir: a.relativeDir, skuPrefix }),
    });
    const data = await res.json();
    if (data.assets) setAssets(data.assets);
    showToast(`Aset ${a.productFolder} berhasil di-rename ke format ${skuPrefix}_Display_01..05!`);
  }

  function generatePromptForSku(sku: string) {
    const item = items.find((i) => i.sku === sku);
    if (!item) return;
    const generated = `Buatkan konten e-commerce untuk produk berikut:
- SKU: ${item.sku}
- Nama Produk: ${item.nama}
- Harga Jual: ${rp(item.hargaJual)} (Diskon ${item.diskon} dari ${rp(item.hargaCoret)})

1. JUDUL SEO (Maks 100 karakter, mengandung kata kunci utama)
2. DESKRIPSI PRODUK PERSUASIF (Keunggulan bahan, ukuran/kapasitas, garansi packing aman)
3. KONSEP 5-IMAGE FORMULA:
   - Gambar 1 (Hero Shot): ...
   - Gambar 2 (Material Shot): ...
   - Gambar 3 (Scale & Detail): ...
   - Gambar 4 (Lifestyle Shot): ...
   - Gambar 5 (Guarantee Shot): ...`;
    setPromptText(generated);
  }

  async function handleSavePrompt() {
    await fetch("/api/prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: promptText }),
    });
    showToast("Prompt berhasil disimpan ke 0.Workspace/prompt.txt!");
  }

  async function handleAddNewSku(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSku),
    });
    const data = await res.json();
    if (data.error) {
      showToast(data.error);
      return;
    }
    if (data.items) setItems(data.items);
    setAddingNew(false);
    setNewSku({ sku: "", nama: "", modal: 0, kemasan: 2500, hargaJual: 0, stok: 10, status: "Draft" });
    showToast(`SKU ${data.item.sku} berhasil ditambahkan!`);
  }

  async function openHistory() {
    const res = await fetch("/api/history");
    const data = await res.json();
    setHistoryLines(data.lines || []);
    setShowHistory(true);
  }

  function handleExportCsv() {
    const header = "SKU,Nama Produk,Modal,Kemasan,Harga Jual,Profit TikTok,Profit Tokped,Stok,Status";
    const rows = filteredItems.map((i) =>
      [i.sku, `"${i.nama}"`, i.modal, i.kemasan, i.hargaJual, i.profitTikTok, i.profitTokped, i.stok, i.status].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Inventaris_Export.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const navItems: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    {
      id: "inventory",
      label: "Inventaris & SKU",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      id: "calculator",
      label: "Kalkulator Harga",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: "assets",
      label: "Audit Aset",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: "sales",
      label: "Penjualan",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: "prompt",
      label: "Generator Prompt",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Floating Pill Sidebar */}
      <aside className="fixed bottom-4 left-1/2 -translate-x-1/2 md:bottom-auto md:left-5 md:top-1/2 md:-translate-y-1/2 md:translate-x-0 z-30 bg-white/95 backdrop-blur border border-slate-200 shadow-lg rounded-full p-1.5 flex flex-row md:flex-col gap-1.5">
        {navItems.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            title={t.label}
            aria-label={t.label}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
              tab === t.id
                ? "bg-emerald-500 text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {t.icon}
          </button>
        ))}
      </aside>

      <main className="max-w-6xl w-full mx-auto px-4 md:pl-24 md:pr-8 py-6 pb-24 md:pb-8 space-y-6">
        {/* TAB 1: INVENTORY */}
        {tab === "inventory" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Total SKU</div>
                <div className="text-2xl font-bold mt-1">{counts.total}</div>
              </div>
              <div className="bg-white shadow-sm border border-emerald-200 rounded-xl p-4">
                <div className="text-xs text-emerald-600">Listing (Aktif)</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">{counts.listing}</div>
              </div>
              <div className="bg-white shadow-sm border border-amber-200 rounded-xl p-4">
                <div className="text-xs text-amber-600">Draft</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">{counts.draft}</div>
              </div>
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Not Listing</div>
                <div className="text-2xl font-bold text-slate-700 mt-1">{counts.notListing}</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Cari SKU atau nama produk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-white shadow-sm border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white shadow-sm border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Status</option>
                <option value="Listing">Listing</option>
                <option value="Draft">Draft</option>
                <option value="Not Listing">Not Listing</option>
              </select>
              {counts.notListing > 0 && (
                <button
                  onClick={handleBulkPrice}
                  className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium whitespace-nowrap transition"
                >
                  Hitung {counts.notListing} SKU
                </button>
              )}
              <button
                onClick={() => setAddingNew(true)}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium whitespace-nowrap transition"
              >
                + Tambah SKU
              </button>
              <button
                onClick={openHistory}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-medium whitespace-nowrap transition"
              >
                Riwayat
              </button>
              <button
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-medium whitespace-nowrap transition"
              >
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto bg-white shadow-sm border border-slate-200 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Modal + Kemasan</th>
                    <th className="px-4 py-3 text-right">Harga Jual</th>
                    <th className="px-4 py-3 text-right">Diskon</th>
                    <th className="px-4 py-3 text-right">Profit TikTok</th>
                    <th className="px-4 py-3 text-right">Profit Tokped</th>
                    <th className="px-4 py-3 text-center">Stok</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredItems.map((item) => (
                    <tr key={item.sku} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-emerald-600">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3 font-medium">{item.nama}</td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {rp(item.modal + item.kemasan)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {rp(item.hargaJual)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">
                        {item.diskon}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600">
                        {rp(item.profitTikTok)}
                      </td>
                      <td className="px-4 py-3 text-right text-sky-600">
                        {rp(item.profitTokped)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            item.stok <= 0
                              ? "bg-rose-100 text-rose-700"
                              : item.stok < 5
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.stok} pcs
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            item.status === "Listing"
                              ? "bg-emerald-500/20 text-emerald-700"
                              : item.status === "Draft"
                              ? "bg-amber-500/20 text-amber-700"
                              : "bg-slate-700 text-slate-700"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setEditing(item)}
                          className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: CALCULATOR */}
        {tab === "calculator" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-semibold">Input Produk & Target</h2>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Modal Barang (Rp)
                </label>
                <input
                  type="number"
                  value={calcModal}
                  onChange={(e) => setCalcModal(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Biaya Kemasan / Packing (Rp)
                </label>
                <input
                  type="number"
                  value={calcKemasan}
                  onChange={(e) => setCalcKemasan(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Target Profit Bersih TikTok (Rp)
                </label>
                <input
                  type="number"
                  value={calcTargetProfit}
                  onChange={(e) => setCalcTargetProfit(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Persentase Diskon Tampilan (%)
                </label>
                <input
                  type="number"
                  value={calcDiskon}
                  onChange={(e) => setCalcDiskon(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLogisticsFee}
                  onChange={(e) => setIncludeLogisticsFee(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                Sertakan Biaya Layanan Logistik (~8,81% sesuai temuan log.txt)
              </label>
            </div>

            <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-semibold">Hasil Perhitungan Harga Tunggal</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Harga Jual Final</div>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {rp(calcResult.hargaJual)}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">
                    Harga Coret (Diskon {calcDiskon}%)
                  </div>
                  <div className="text-2xl font-bold text-slate-800 mt-1">
                    {rp(calcResult.hargaCoret)}
                  </div>
                </div>
              </div>
              <div className="space-y-2 text-sm border-t border-slate-200 pt-4">
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Potongan TikTok ({calcResult.tiktokPct}% + Rp1.250)
                  </span>
                  <span className="text-rose-600">-{rp(calcResult.adminTikTok)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-700">Profit Bersih TikTok</span>
                  <span className="text-emerald-600">{rp(calcResult.profitTikTok)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200/60">
                  <span className="text-slate-500">Potongan Tokopedia (~6,5%)</span>
                  <span className="text-rose-600">-{rp(calcResult.adminTokped)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-700">Profit Bersih Tokopedia</span>
                  <span className="text-sky-600">{rp(calcResult.profitTokped)}</span>
                </div>
                <div className="pt-3 mt-3 border-t border-slate-200 flex justify-between text-xs">
                  <span className="text-slate-500">Batas Aman / Break-Even (Profit = Rp0 di TikTok)</span>
                  <span className="font-bold text-amber-600">
                    {rp((calcModal + calcKemasan + 1250) / (1 - (includeLogisticsFee ? 0.2681 : 0.18)))}
                  </span>
                </div>
              </div>
            </div>

            {/* Kalkulator Bundling / Paket Hemat */}
            <div className="md:col-span-2 bg-white shadow-sm border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">Kalkulator Bundling / Paket Hemat</h2>
                  <p className="text-xs text-slate-500">
                    Pilih 2+ SKU untuk menghitung harga paket (hemat biaya pemrosesan Rp1.250 karena 1 pesanan)
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Target Profit Paket:</span>
                  <input
                    type="number"
                    value={bundleTargetProfit}
                    onChange={(e) => setBundleTargetProfit(Number(e.target.value))}
                    className="w-28 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                {items.map((i) => {
                  const selected = bundleSkus.includes(i.sku);
                  return (
                    <button
                      key={i.sku}
                      type="button"
                      onClick={() =>
                        setBundleSkus(
                          selected
                            ? bundleSkus.filter((s) => s !== i.sku)
                            : [...bundleSkus, i.sku]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition ${
                        selected
                          ? "bg-emerald-500 text-white"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {i.sku} ({rp(i.modal)})
                    </button>
                  );
                })}
              </div>
              {bundleSkus.length > 0 && (() => {
                const selectedItems = items.filter((i) => bundleSkus.includes(i.sku));
                const totalModal = selectedItems.reduce((a, b) => a + b.modal, 0);
                const totalKemasan = selectedItems.reduce((a, b) => a + b.kemasan, 0) || 2500;
                const pct = includeLogisticsFee ? 0.2681 : 0.18;
                const hargaPaket = (totalModal + totalKemasan + bundleTargetProfit + 1250) / (1 - pct);
                const hargaNormal = selectedItems.reduce((a, b) => a + b.hargaJual, 0);
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div className="text-xs text-slate-500">Total Modal + Kemasan</div>
                      <div className="text-base font-bold mt-0.5">{rp(totalModal + totalKemasan)}</div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                      <div className="text-xs text-emerald-700">Harga Jual Paket</div>
                      <div className="text-base font-bold text-emerald-700 mt-0.5">{rp(hargaPaket)}</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div className="text-xs text-slate-500">Harga Satuan Total</div>
                      <div className="text-base font-bold text-slate-700 mt-0.5">{rp(hargaNormal)}</div>
                    </div>
                    <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                      <div className="text-xs text-sky-700">Hemat Pembeli</div>
                      <div className="text-base font-bold text-sky-700 mt-0.5">
                        {hargaNormal > hargaPaket ? rp(hargaNormal - hargaPaket) : "Rp0"}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 3: ASSETS AUDIT */}
        {tab === "assets" && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {assets.map((a, idx) => (
              <div
                key={idx}
                className="bg-white shadow-sm border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500">{a.category}</div>
                    <div className="font-semibold text-slate-900">{a.productFolder}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      a.isComplete5Images
                        ? "bg-emerald-500/20 text-emerald-700"
                        : "bg-amber-500/20 text-amber-700"
                    }`}
                  >
                    {a.displayImages.length}/5 Gambar
                  </span>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>Info Produk: {a.hasInfoFile ? "✅ Ada" : "❌ Belum ada"}</div>
                  <div>Video: {a.videos.length > 0 ? `✅ ${a.videos.length} file` : "—"}</div>
                  <div>Gambar Mentah: {a.rawImages.length} file</div>
                </div>
                {a.namingIssues.length > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 text-xs text-amber-700 space-y-2">
                    <div>
                      <div className="font-semibold mb-0.5">Perlu Rename Standar:</div>
                      <div className="truncate">{a.namingIssues.join(", ")}</div>
                    </div>
                    <button
                      onClick={() => handleRenameAssets(a)}
                      className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-white font-medium transition"
                    >
                      1-Klik Rename ke Standar
                    </button>
                  </div>
                )}
                <button
                  onClick={() => setPreviewAsset(a)}
                  className="w-full py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
                >
                  Preview 5-Gambar & Info Produk
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: SALES */}
        {tab === "sales" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Total Transaksi</div>
                <div className="text-2xl font-bold mt-1">{sales.length}</div>
              </div>
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Total Omzet</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {rp(sales.reduce((acc, s) => acc + s.subtotalAfterDiscount, 0))}
                </div>
              </div>
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-rose-600">Total Potongan</div>
                <div className="text-2xl font-bold text-rose-600 mt-1">
                  -{rp(sales.reduce((acc, s) => acc + s.totalFees, 0))}
                </div>
              </div>
              <div className="bg-white shadow-sm border border-emerald-200 rounded-xl p-4">
                <div className="text-xs text-emerald-600">Total Dana Cair</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  {rp(sales.reduce((acc, s) => acc + s.netSettlement, 0))}
                </div>
              </div>
            </div>
            <div className="grid lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleSaveSale}
              className="bg-white shadow-sm border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Input Settlement TikTok Shop</h2>
                {sampleLog && (
                  <button
                    type="button"
                    onClick={() => setRawSettlement(sampleLog)}
                    className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-700 text-emerald-600"
                  >
                    Muat Contoh log.txt
                  </button>
                )}
              </div>
              <textarea
                rows={10}
                value={rawSettlement}
                onChange={(e) => setRawSettlement(e.target.value)}
                placeholder="Paste teks Detail Penyelesaian Pembayaran dari TikTok Shop di sini..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm"
              >
                Parse & Simpan ke Laporan Penjualan
              </button>
              {salesMsg && (
                <div className="text-xs text-emerald-600 bg-emerald-500/10 border border-emerald-500/30 rounded p-2">
                  {salesMsg}
                </div>
              )}
            </form>

            <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-semibold">Riwayat Penjualan Tersimpan ({sales.length})</h2>
              {sales.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada data penjualan tersimpan. Silakan paste teks dari log.txt di sebelah kiri.
                </p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {sales.map((s) => (
                    <div
                      key={s.id}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between font-semibold text-sm">
                        <span className="text-emerald-600">#{s.orderId}</span>
                        <span>{rp(s.netSettlement)}</span>
                      </div>
                      <div className="text-slate-500">
                        {s.platform} • {s.orderDate}
                      </div>
                      <div className="flex justify-between text-slate-700 pt-1">
                        <span>Subtotal: {rp(s.subtotalAfterDiscount)}</span>
                        <span className="text-rose-600">
                          Total Biaya: -{rp(s.totalFees)} (Logistik: -{rp(s.logisticsServiceFee)})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        )}

        {/* TAB 5: PROMPT GENERATOR */}
        {tab === "prompt" && (
          <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Generator Prompt & Caption (prompt.txt)</h2>
                <p className="text-xs text-slate-500">
                  Pilih SKU untuk membuat template prompt SEO & 5-Image Formula, lalu simpan ke 0.Workspace/prompt.txt
                </p>
              </div>
              <div className="flex gap-2">
                <select
                  value={selectedPromptSku}
                  onChange={(e) => {
                    setSelectedPromptSku(e.target.value);
                    generatePromptForSku(e.target.value);
                  }}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih SKU --</option>
                  {items.map((i) => (
                    <option key={i.sku} value={i.sku}>
                      {i.sku} - {i.nama.slice(0, 30)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <textarea
              rows={12}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Pilih SKU di atas atau tulis prompt Anda di sini..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm font-mono focus:outline-none focus:border-emerald-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(promptText);
                  showToast("Prompt disalin ke clipboard!");
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium"
              >
                Copy Prompt
              </button>
              <button
                type="button"
                onClick={handleSavePrompt}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold"
              >
                Simpan ke prompt.txt
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Preview Asset & Info Modal */}
      {previewAsset && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">{previewAsset.category}</div>
                <h3 className="text-lg font-bold">{previewAsset.productFolder}</h3>
              </div>
              <button
                onClick={() => setPreviewAsset(null)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {previewAsset.displayImages.map((img) => (
                <div key={img} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <img
                    src={`/api/assets/image?path=${encodeURIComponent(
                      `${previewAsset.relativeDir}/Aset Gambar/${img}`
                    )}`}
                    alt={img}
                    className="w-full h-28 object-cover"
                  />
                  <div className="p-1 text-[10px] text-slate-600 truncate text-center">
                    {img}
                  </div>
                </div>
              ))}
            </div>
            {previewAsset.infoText && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Informasi_Produk.txt
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(previewAsset.infoText);
                      showToast("Informasi_Produk.txt disalin!");
                    }}
                    className="text-xs px-2.5 py-1 rounded bg-emerald-500 text-white font-medium"
                  >
                    Copy Deskripsi
                  </button>
                </div>
                <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {previewAsset.infoText}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-full shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Tambah SKU Baru Modal */}
      {addingNew && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleAddNewSku}
            className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-lg font-bold">Tambah Produk / SKU Baru</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">SKU</label>
                <input
                  required
                  placeholder="cth: PNC-01"
                  value={newSku.sku}
                  onChange={(e) => setNewSku({ ...newSku, sku: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Stok Awal</label>
                <input
                  type="number"
                  value={newSku.stok}
                  onChange={(e) => setNewSku({ ...newSku, stok: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-slate-500 mb-1">Nama Produk</label>
                <input
                  required
                  placeholder="cth: Panci Stainless 24cm"
                  value={newSku.nama}
                  onChange={(e) => setNewSku({ ...newSku, nama: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Modal (Rp)</label>
                <input
                  type="number"
                  value={newSku.modal}
                  onChange={(e) => setNewSku({ ...newSku, modal: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Kemasan (Rp)</label>
                <input
                  type="number"
                  value={newSku.kemasan}
                  onChange={(e) => setNewSku({ ...newSku, kemasan: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Harga Jual (Rp)</label>
                <input
                  type="number"
                  value={newSku.hargaJual}
                  onChange={(e) => setNewSku({ ...newSku, hargaJual: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Status</label>
                <select
                  value={newSku.status}
                  onChange={(e) => setNewSku({ ...newSku, status: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                >
                  <option value="Draft">Draft</option>
                  <option value="Listing">Listing</option>
                  <option value="Not Listing">Not Listing</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingNew(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 text-white font-semibold text-sm"
              >
                Simpan SKU
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Riwayat Perubahan Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-2xl max-h-[85vh] flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Riwayat Perubahan (Riwayat_Perubahan.txt)</h3>
              <button
                onClick={() => setShowHistory(false)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm"
              >
                Tutup
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3">
              {historyLines.map((line, i) => (
                <div key={i} className="border-b border-slate-200/60 pb-1.5 last:border-0">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white shadow-sm border border-slate-300 rounded-xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-lg font-bold">Edit SKU: {editing.sku}</h3>
            <div className="text-xs text-slate-500">{editing.nama}</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Modal</label>
                <input
                  type="number"
                  value={editing.modal}
                  onChange={(e) =>
                    setEditing({ ...editing, modal: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Kemasan</label>
                <input
                  type="number"
                  value={editing.kemasan}
                  onChange={(e) =>
                    setEditing({ ...editing, kemasan: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Harga Jual</label>
                <input
                  type="number"
                  value={editing.hargaJual}
                  onChange={(e) =>
                    setEditing({ ...editing, hargaJual: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Stok (pcs)</label>
                <input
                  type="number"
                  value={editing.stok}
                  onChange={(e) =>
                    setEditing({ ...editing, stok: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                >
                  <option value="Listing">Listing</option>
                  <option value="Draft">Draft</option>
                  <option value="Not Listing">Not Listing</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm"
              >
                {saving ? "Menyimpan..." : "Simpan ke CSV"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

