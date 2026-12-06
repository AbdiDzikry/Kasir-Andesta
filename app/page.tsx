"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";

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
  const [tab, setTab] = useState<"dashboard" | "inventory" | "calculator" | "sales" | "fees" | "assets" | "prompt">("dashboard");

  // Inventory state
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [invPage, setInvPage] = useState(1);
  const PAGE_SIZE = 8;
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
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockNewModal, setRestockNewModal] = useState(0);

  // AI Assistant state
  const [aiOpen, setAiOpen] = useState(false);
  const [salesChartPeriod, setSalesChartPeriod] = useState<"month" | "year">("month");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  // Fee & Tax Settings state
  const [showFeeSettings, setShowFeeSettings] = useState(false);
  const [feeSettings, setFeeSettings] = useState({
    tiktokPlatformPct: 10,
    tiktokDynamicPct: 8,
    tiktokLogisticsPct: 8.81,
    taxOtherPct: 0,
    tiktokFixedFee: 1250,
    tokpedPct: 6.5,
  });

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
      .then((d) => {
        if (d.items && d.items.length > 0) {
          setItems(d.items);
          localStorage.setItem("kasir_andesta_inventory", JSON.stringify(d.items));
        } else {
          const saved = localStorage.getItem("kasir_andesta_inventory");
          if (saved) setItems(JSON.parse(saved));
        }
      })
      .catch(() => {
        const saved = localStorage.getItem("kasir_andesta_inventory");
        if (saved) setItems(JSON.parse(saved));
      });
    fetch("/api/assets")
      .then((r) => r.json())
      .then((d) => setAssets(d.assets || []))
      .catch(() => {});
    fetch("/api/sales")
      .then((r) => r.json())
      .then((d) => {
        if (d.sales && d.sales.length > 0) {
          setSales(d.sales);
        } else {
          const savedSales = localStorage.getItem("kasir_andesta_sales");
          if (savedSales) setSales(JSON.parse(savedSales));
        }
        setSampleLog(d.sampleLog || "");
      })
      .catch(() => {
        const savedSales = localStorage.getItem("kasir_andesta_sales");
        if (savedSales) setSales(JSON.parse(savedSales));
      });
    fetch("/api/prompt")
      .then((r) => r.json())
      .then((d) => setPromptText(d.content || ""))
      .catch(() => {});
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
    const baseTiktokPct =
      (feeSettings.tiktokPlatformPct +
        feeSettings.tiktokDynamicPct +
        (includeLogisticsFee ? feeSettings.tiktokLogisticsPct : 0) +
        feeSettings.taxOtherPct) /
      100;
    const divisor = Math.max(0.01, 1 - baseTiktokPct);
    const fixedFee = feeSettings.tiktokFixedFee;
    const hargaJual = (calcModal + calcKemasan + calcTargetProfit + fixedFee) / divisor;
    const diskonDecimal = Math.min(99, Math.max(0, calcDiskon)) / 100;
    const hargaCoret = diskonDecimal < 1 ? hargaJual / (1 - diskonDecimal) : hargaJual;
    const adminTikTok = hargaJual * baseTiktokPct + fixedFee;
    const profitTikTok = hargaJual - adminTikTok - calcModal - calcKemasan;
    const tokpedDecimal = (feeSettings.tokpedPct + feeSettings.taxOtherPct) / 100;
    const adminTokped = hargaJual * tokpedDecimal;
    const profitTokped = hargaJual - adminTokped - calcModal - calcKemasan;
    return {
      hargaJual,
      hargaCoret,
      adminTikTok,
      profitTikTok,
      adminTokped,
      profitTokped,
      tiktokPct: (baseTiktokPct * 100).toFixed(2),
    };
  }, [calcModal, calcKemasan, calcTargetProfit, calcDiskon, includeLogisticsFee, feeSettings]);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const updated = items.map((i) => (i.sku === editing.sku ? editing : i));
    setItems(updated);
    localStorage.setItem("kasir_andesta_inventory", JSON.stringify(updated));
    try {
      await fetch("/api/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
    } catch {}
    setSaving(false);
    setEditing(null);
    showToast(`SKU ${editing.sku} berhasil disimpan!`);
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
    const skuClean = newSku.sku.trim().toUpperCase();
    if (!skuClean || !newSku.nama.trim()) return;
    if (items.some((i) => i.sku.toLowerCase() === skuClean.toLowerCase())) {
      showToast("SKU sudah ada di inventaris!");
      return;
    }
    const adminTikTok = newSku.hargaJual > 0 ? Math.round(newSku.hargaJual * 0.2681 + 1250) : 0;
    const profitTikTok = newSku.hargaJual > 0 ? newSku.hargaJual - adminTikTok - newSku.modal - newSku.kemasan : 0;
    const adminTokped = newSku.hargaJual > 0 ? Math.round(newSku.hargaJual * 0.065) : 0;
    const profitTokped = newSku.hargaJual > 0 ? newSku.hargaJual - adminTokped - newSku.modal - newSku.kemasan : 0;

    const createdItem: InventoryItem = {
      sku: skuClean,
      nama: newSku.nama.trim(),
      modal: newSku.modal,
      kemasan: newSku.kemasan,
      hargaCoret: 0,
      diskon: "80%",
      hargaJual: newSku.hargaJual,
      adminTokped,
      profitTokped,
      adminTikTok,
      profitTikTok,
      status: newSku.status,
      terakhirUpdate: new Date().toLocaleDateString("id-ID"),
      stok: newSku.stok,
    };
    const updated = [createdItem, ...items];
    setItems(updated);
    localStorage.setItem("kasir_andesta_inventory", JSON.stringify(updated));
    try {
      await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSku),
      });
    } catch {}
    setAddingNew(false);
    setNewSku({ sku: "", nama: "", modal: 0, kemasan: 2500, hargaJual: 0, stok: 10, status: "Draft" });
    showToast(`SKU ${skuClean} berhasil ditambahkan!`);
  }

  async function handleImportInventoryCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length <= 1) return;
    const parsed: InventoryItem[] = lines.slice(1).map((line) => {
      const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      return {
        sku: cols[0] || "",
        nama: cols[1] || "",
        modal: Number(cols[2] || 0),
        kemasan: Number(cols[3] || 0),
        hargaCoret: Number(cols[4] || 0),
        diskon: cols[5] || "0%",
        hargaJual: Number(cols[6] || 0),
        adminTokped: Number(cols[7] || 0),
        profitTokped: Number(cols[8] || 0),
        adminTikTok: Number(cols[9] || 0),
        profitTikTok: Number(cols[10] || 0),
        status: cols[11] || "Draft",
        terakhirUpdate: cols[12] || "",
        stok: cols[13] !== undefined && cols[13] !== "" ? Number(cols[13]) : 10,
      };
    });
    setItems(parsed);
    localStorage.setItem("kasir_andesta_inventory", JSON.stringify(parsed));
    showToast(`${parsed.length} SKU berhasil diimport dari CSV!`);
    e.target.value = "";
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

  async function handleRestockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!restockItem) return;
    const res = await fetch("/api/inventory/restock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku: restockItem.sku,
        qty: restockQty,
        newModal: restockNewModal > 0 ? restockNewModal : undefined,
      }),
    });
    const data = await res.json();
    if (data.items) setItems(data.items);
    setRestockItem(null);
    showToast(`Restock ${restockItem.sku} +${restockQty} pcs berhasil!`);
  }

  async function handleCsvSalesUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const csvText = await file.text();
    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = await res.json();
    if (data.sales) {
      setSales(data.sales);
      showToast(`${data.imported || 0} transaksi berhasil diimport dari CSV!`);
    }
    e.target.value = "";
  }

  async function handleImageSalesUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || "");
      const base64 = result.split(",")[1] || "";
      if (!base64) return;
      showToast("AI sedang membaca gambar...");
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, imageMimeType: file.type }),
      });
      const data = await res.json();
      if (data.sales) {
        setSales(data.sales);
        setSalesMsg(`Pesanan ${data.record?.orderId || ""} berhasil dibaca AI dari gambar!`);
        setTimeout(() => setSalesMsg(""), 4000);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleAskAi(question?: string) {
    const q = (question ?? aiPrompt).trim();
    if (!q || aiLoading) return;
    setAiMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!question) setAiPrompt("");
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: q }),
      });
      const data = await res.json();
      setAiMessages((prev) => [
        ...prev,
        { role: "ai", text: data.reply || data.error || "Terjadi kesalahan." },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: "ai", text: "Gagal terhubung ke server AI." },
      ]);
    } finally {
      setAiLoading(false);
    }
  }

  const navItems: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      id: "inventory",
      label: "Barang & Stok",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      id: "calculator",
      label: "Hitung Harga",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: "sales",
      label: "Uang Masuk",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: "fees",
      label: "Info Potongan",
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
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
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
              tab === t.id
                ? "bg-emerald-500 text-white shadow-md scale-105"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 hover:scale-105"
            }`}
          >
            {t.icon}
          </button>
        ))}
      </aside>

      <main className="max-w-[1440px] w-full mx-auto px-4 md:pl-24 md:pr-8 py-6 pb-24 md:pb-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {tab === "dashboard"
                ? "Dashboard Toko"
                : tab === "inventory"
                ? "Barang & Stok"
                : tab === "calculator"
                ? "Hitung Harga Jual"
                : tab === "sales"
                ? "Catatan Uang Masuk"
                : "Informasi Potongan Platform"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kasir Andesta
            </p>
          </div>
        </div>
        <div key={tab} className="animate-fade-slide space-y-6">
        {/* TAB 0: DASHBOARD */}
        {tab === "dashboard" && (() => {
          const activeItems = items.filter((i) => i.hargaJual > 0);
          const topProfitItems = [...activeItems]
            .sort((a, b) => b.profitTokped - a.profitTokped)
            .slice(0, 6);
          const maxProfit = Math.max(1, ...topProfitItems.map((i) => i.profitTokped));
          const totalOmzet = sales.reduce((acc, s) => acc + s.subtotalAfterDiscount, 0);
          const totalFees = sales.reduce((acc, s) => acc + s.totalFees, 0);
          const totalNet = sales.reduce((acc, s) => acc + s.netSettlement, 0);
          const stokAman = items.filter((i) => i.stok >= 5).length;
          const stokTipis = items.filter((i) => i.stok > 0 && i.stok < 5).length;
          const stokHabis = items.filter((i) => i.stok <= 0).length;

          return (
            <div className="space-y-6">
              {/* 4 Kartu Ringkasan Utama */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                <div className="bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                  <div className="text-[11px] sm:text-xs text-slate-500">Total Produk</div>
                  <div className="text-lg sm:text-2xl font-bold mt-0.5 sm:mt-1">{counts.total}</div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {counts.listing} Aktif • {counts.draft} Draft • {counts.notListing} Belum
                  </div>
                </div>
                <div className="bg-white shadow-sm border border-amber-200 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                  <div className="text-[11px] sm:text-xs text-amber-600">Stok Perhatian</div>
                  <div className="text-lg sm:text-2xl font-bold text-amber-600 mt-0.5 sm:mt-1">{stokTipis + stokHabis}</div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {stokTipis} menipis • {stokHabis} habis
                  </div>
                </div>
                <div className="bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                  <div className="text-[11px] sm:text-xs text-slate-500">Nilai Aset Stok</div>
                  <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                    {rp(items.reduce((acc, i) => acc + i.modal * (i.stok ?? 0), 0))}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {items.reduce((acc, i) => acc + (i.stok ?? 0), 0)} pcs di gudang
                  </div>
                </div>
                <div className="bg-white shadow-sm border border-emerald-200 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                  <div className="text-[11px] sm:text-xs text-emerald-600">Total Uang Cair</div>
                  <div className="text-lg sm:text-2xl font-bold text-emerald-600 mt-0.5 sm:mt-1 truncate">{rp(totalNet)}</div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {sales.length} transaksi tercatat
                  </div>
                </div>
              </div>

              {/* Visual Charts (Recharts) */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-6">
                {/* Chart 1: Grouped Bar Chart Profit TikTok vs Tokopedia */}
                <div className="col-span-1 lg:col-span-2 bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 space-y-2 sm:space-y-4">
                  <div>
                    <h2 className="text-[11px] sm:text-base font-semibold text-slate-900 leading-tight">Untung: TikTok vs Tokped</h2>
                    <p className="text-[9px] sm:text-xs text-slate-500">Top 8 produk aktif</p>
                  </div>
                  <div className="w-full h-[140px] sm:h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...activeItems]
                          .sort((a, b) => b.profitTokped - a.profitTokped)
                          .slice(0, 8)
                          .map((i) => ({
                            name: i.sku,
                            TikTok: i.profitTikTok,
                            Tokopedia: i.profitTokped,
                          }))}
                        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                        <YAxis width={36} tick={{ fontSize: 9, fill: "#64748b" }} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                        <Tooltip formatter={(val) => rp(Number(val))} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="TikTok" fill="#10b981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Tokopedia" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Donut Chart Kesehatan Stok */}
                <div className="col-span-1 bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 space-y-2 sm:space-y-4">
                  <div>
                    <h2 className="text-[11px] sm:text-base font-semibold text-slate-900 leading-tight">Kesehatan Stok</h2>
                    <p className="text-[9px] sm:text-xs text-slate-500">{counts.total} produk</p>
                  </div>
                  <div className="w-full h-[140px] sm:h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Stok Aman", value: stokAman },
                            { name: "Menipis", value: stokTipis },
                            { name: "Habis", value: stokHabis },
                          ]}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="46%"
                          innerRadius="42%"
                          outerRadius="70%"
                          paddingAngle={3}
                        >
                          <Cell fill="#10b981" />
                          <Cell fill="#f59e0b" />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Chart 3: Nilai Aset Modal per Produk & Ringkasan Uang Masuk */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-6">
                <div className="col-span-1 lg:col-span-2 bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 space-y-2 sm:space-y-4">
                  <div>
                    <h2 className="text-[11px] sm:text-base font-semibold text-slate-900 leading-tight">Nilai Aset Stok</h2>
                    <p className="text-[9px] sm:text-xs text-slate-500">Top 6 modal terbesar</p>
                  </div>
                  <div className="w-full h-[140px] sm:h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...items]
                          .map((i) => ({ name: i.sku, NilaiModal: i.modal * (i.stok ?? 0) }))
                          .sort((a, b) => b.NilaiModal - a.NilaiModal)
                          .slice(0, 6)}
                        margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                        <YAxis width={36} tick={{ fontSize: 9, fill: "#64748b" }} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                        <Tooltip formatter={(val) => rp(Number(val))} />
                        <Bar dataKey="NilaiModal" name="Nilai Modal" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="col-span-1 bg-white shadow-sm border border-slate-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 space-y-2 sm:space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <h2 className="text-[11px] sm:text-base font-semibold text-slate-900 leading-tight">Tren Penjualan</h2>
                      <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
                        <button
                          type="button"
                          onClick={() => setSalesChartPeriod("month")}
                          className={`px-2 py-0.5 rounded-md font-medium ${
                            salesChartPeriod === "month" ? "bg-white shadow-sm text-slate-900" : "text-slate-500"
                          }`}
                        >
                          Per Bulan
                        </button>
                        <button
                          type="button"
                          onClick={() => setSalesChartPeriod("year")}
                          className={`px-2 py-0.5 rounded-md font-medium ${
                            salesChartPeriod === "year" ? "bg-white shadow-sm text-slate-900" : "text-slate-500"
                          }`}
                        >
                          Per Tahun
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{sales.length} transaksi tercatat</p>
                  </div>
                  <div className="w-full" style={{ height: 150 }}>
                    <ResponsiveContainer width="100%" height={150}>
                      <AreaChart
                        data={(() => {
                          const map = new Map<string, { label: string; Omzet: number; Cair: number }>();
                          for (const s of sales) {
                            const parts = (s.orderDate || "").split("/");
                            const key =
                              salesChartPeriod === "year"
                                ? parts[2] || "2026"
                                : parts.length === 3
                                ? `${parts[1]}/${parts[2]}`
                                : s.orderDate || "Lainnya";
                            const cur = map.get(key) || { label: key, Omzet: 0, Cair: 0 };
                            cur.Omzet += s.subtotalAfterDiscount;
                            cur.Cair += s.netSettlement;
                            map.set(key, cur);
                          }
                          return map.size > 0
                            ? Array.from(map.values())
                            : [{ label: "Belum ada", Omzet: 0, Cair: 0 }];
                        })()}
                        margin={{ top: 5, right: 5, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                        <Tooltip formatter={(val) => rp(Number(val))} />
                        <Area type="monotone" dataKey="Omzet" stroke="#0ea5e9" fill="#e0f2fe" />
                        <Area type="monotone" dataKey="Cair" stroke="#10b981" fill="#d1fae5" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 pt-1">
                    <div className="bg-slate-50 rounded-lg px-2 py-1.5 flex sm:block justify-between items-center sm:text-center">
                      <div className="text-[10px] text-slate-500">Omzet</div>
                      <div className="text-[11px] sm:text-xs font-bold text-slate-900">{rp(totalOmzet)}</div>
                    </div>
                    <div className="bg-rose-50 rounded-lg px-2 py-1.5 flex sm:block justify-between items-center sm:text-center">
                      <div className="text-[10px] text-rose-600">Potongan</div>
                      <div className="text-[11px] sm:text-xs font-bold text-rose-600">-{rp(totalFees)}</div>
                    </div>
                    <div className="bg-emerald-50 rounded-lg px-2 py-1.5 flex sm:block justify-between items-center sm:text-center">
                      <div className="text-[10px] text-emerald-700">Uang Cair</div>
                      <div className="text-[11px] sm:text-xs font-bold text-emerald-700">{rp(totalNet)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stock Aging (Umur Stok di Gudang) */}
              <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-slate-900">Stock Aging (Umur Stok di Gudang)</h2>
                    <p className="text-xs text-slate-500">Produk terlama belum ada pergerakan / update stok</p>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {items.slice(0, 4).map((i) => (
                    <div key={i.sku} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-emerald-600">{i.sku}</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">
                          {i.stok} pcs
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-800 truncate">{i.nama}</div>
                      <div className="text-[11px] text-slate-500">Update: {i.terakhirUpdate || "-"}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 1: INVENTORY */}
        {tab === "inventory" && (
          <div className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-800">
              <strong>Barang & Stok:</strong> Pantau stok perabotan Anda di sini. Klik <strong>+Stok</strong> jika baru kulakan, atau <strong>Edit</strong> untuk ubah harga & status.
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Total Produk</div>
                <div className="text-2xl font-bold mt-1">{counts.total}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {counts.listing} Aktif • {counts.draft} Draft • {counts.notListing} Belum
                </div>
              </div>
              <div className="bg-white shadow-sm border border-amber-200 rounded-xl p-4">
                <div className="text-xs text-amber-600">Stok Menipis (&lt; 5 pcs)</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">
                  {items.filter((i) => i.stok < 5).length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {items.filter((i) => i.stok <= 0).length} produk stok habis (0)
                </div>
              </div>
              <div className="bg-white shadow-sm border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Nilai Aset Stok (Modal)</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {rp(items.reduce((acc, i) => acc + i.modal * (i.stok ?? 0), 0))}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Total {items.reduce((acc, i) => acc + (i.stok ?? 0), 0)} pcs di gudang
                </div>
              </div>
              <div className="bg-white shadow-sm border border-emerald-200 rounded-xl p-4">
                <div className="text-xs text-emerald-600">Total Uang Cair</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  {rp(sales.reduce((acc, s) => acc + s.netSettlement, 0))}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Dari {sales.length} transaksi tercatat
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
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
              <label className="px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-700 text-sm font-medium whitespace-nowrap transition cursor-pointer">
                Import CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleImportInventoryCsv}
                  className="hidden"
                />
              </label>
              <button
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-medium whitespace-nowrap transition"
              >
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto bg-white shadow-sm border border-slate-200 rounded-2xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold tracking-wider uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">Kode</th>
                    <th className="px-4 py-3.5">Produk</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Modal + Packing</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Harga Jual</th>
                    <th className="px-4 py-3.5 text-right">Diskon</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Untung TikTok</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Untung Tokped</th>
                    <th className="px-4 py-3.5 text-center">Stok</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredItems
                    .slice((invPage - 1) * PAGE_SIZE, invPage * PAGE_SIZE)
                    .map((item) => (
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
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                            item.stok <= 0
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : item.stok < 5
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.stok <= 0
                                ? "bg-rose-500"
                                : item.stok < 5
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                            }`}
                          />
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
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setEditing(item)}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              setRestockItem(item);
                              setRestockQty(10);
                              setRestockNewModal(item.modal);
                            }}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold transition"
                          >
                            +Stok
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredItems.length > PAGE_SIZE && (
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Menampilkan {(invPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(invPage * PAGE_SIZE, filteredItems.length)} dari{" "}
                    {filteredItems.length} barang
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={invPage <= 1}
                      onClick={() => setInvPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-medium transition active:scale-95"
                    >
                      Sebelumnya
                    </button>
                    <span className="px-2 font-semibold text-slate-700">
                      {invPage} / {Math.ceil(filteredItems.length / PAGE_SIZE)}
                    </span>
                    <button
                      type="button"
                      disabled={invPage >= Math.ceil(filteredItems.length / PAGE_SIZE)}
                      onClick={() =>
                        setInvPage((p) =>
                          Math.min(Math.ceil(filteredItems.length / PAGE_SIZE), p + 1)
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-medium transition active:scale-95"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CALCULATOR */}
        {tab === "calculator" && (
          <div className="space-y-4">
            <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-xs text-sky-800">
              <strong>Hitung Harga Jual:</strong> Masukkan harga beli, biaya packing, dan untung yang Anda mau. Sistem otomatis menghitung harga jual aman agar tidak rugi di TikTok & Tokopedia.
            </div>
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

            <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Hasil Perhitungan Harga</h2>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  1 Harga Tunggal
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between">
                  <div className="text-xs text-emerald-100 font-medium">Harga Jual Final</div>
                  <div className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                    {rp(calcResult.hargaJual)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(String(Math.round(calcResult.hargaJual)));
                      showToast("Harga jual disalin!");
                    }}
                    className="mt-2 self-start text-[11px] px-2.5 py-1 rounded-full bg-white/20 hover:bg-white/30 text-white font-medium transition"
                  >
                    Copy Harga
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-medium">Harga Coret</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                      -{calcDiskon}%
                    </span>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-400 line-through mt-1">
                    {rp(calcResult.hargaCoret)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-2">
                    Harga sebelum diskon
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">TikTok Shop</div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Potongan ({calcResult.tiktokPct}%)</span>
                    <span className="text-rose-600 font-medium">-{rp(calcResult.adminTikTok)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200">
                    <span className="text-slate-700">Untung</span>
                    <span className="text-emerald-600">{rp(calcResult.profitTikTok)}</span>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">Tokopedia</div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Potongan ({feeSettings.tokpedPct}%)</span>
                    <span className="text-rose-600 font-medium">-{rp(calcResult.adminTokped)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200">
                    <span className="text-slate-700">Untung</span>
                    <span className="text-sky-600">{rp(calcResult.profitTokped)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                <span className="text-amber-800 font-medium">Batas Aman (Biar Gak Rugi)</span>
                <span className="font-bold text-amber-900">
                  {rp((calcModal + calcKemasan + feeSettings.tiktokFixedFee) / Math.max(0.01, 1 - (feeSettings.tiktokPlatformPct + feeSettings.tiktokDynamicPct + (includeLogisticsFee ? feeSettings.tiktokLogisticsPct : 0) + feeSettings.taxOtherPct) / 100))}
                </span>
              </div>
            </div>

            {/* Pengaturan Pajak & Potongan (Langsung Tampil) */}
            <div className="md:col-span-2 bg-white shadow-sm border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">Pengaturan Pajak & Potongan Platform</h2>
                  <p className="text-xs text-slate-500">Pilih preset kategori atau ubah persentase potongan sesuai toko Anda</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFeeSettings({
                        tiktokPlatformPct: 10,
                        tiktokDynamicPct: 8,
                        tiktokLogisticsPct: 8.81,
                        taxOtherPct: 0,
                        tiktokFixedFee: 1250,
                        tokpedPct: 16.5,
                      })
                    }
                    className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium"
                  >
                    TikTok (Rumah & Dapur)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFeeSettings({
                        ...feeSettings,
                        tokpedPct: 16.5,
                      })
                    }
                    className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-medium"
                  >
                    Tokopedia (8.5% + Dinamis 8%)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFeeSettings({
                        ...feeSettings,
                        tokpedPct: 14,
                      })
                    }
                    className="px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-medium"
                  >
                    Shopee (Admin 10% + XTRA 4%)
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Komisi TikTok (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={feeSettings.tiktokPlatformPct}
                    onChange={(e) => setFeeSettings({ ...feeSettings, tiktokPlatformPct: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Dinamis (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={feeSettings.tiktokDynamicPct}
                    onChange={(e) => setFeeSettings({ ...feeSettings, tiktokDynamicPct: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Logistik (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={feeSettings.tiktokLogisticsPct}
                    onChange={(e) => setFeeSettings({ ...feeSettings, tiktokLogisticsPct: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Pajak / Lainnya (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={feeSettings.taxOtherPct}
                    onChange={(e) => setFeeSettings({ ...feeSettings, taxOtherPct: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Proses Tetap (Rp)</label>
                  <input
                    type="number"
                    value={feeSettings.tiktokFixedFee}
                    onChange={(e) => setFeeSettings({ ...feeSettings, tiktokFixedFee: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Tokped / Shopee (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={feeSettings.tokpedPct}
                    onChange={(e) => setFeeSettings({ ...feeSettings, tokpedPct: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                  />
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
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
              <strong>Catatan Uang Masuk:</strong> Paste rincian pesanan dari TikTok Shop atau upload file CSV penjualan untuk melihat total uang bersih yang cair.
            </div>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Input Settlement TikTok Shop</h2>
                <div className="flex items-center gap-2">
                  <label className="text-xs px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium cursor-pointer">
                    Upload Screenshot
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageSalesUpload}
                      className="hidden"
                    />
                  </label>
                  <label className="text-xs px-2.5 py-1 rounded bg-sky-50 hover:bg-sky-100 text-sky-700 font-medium cursor-pointer">
                    Import CSV Massal
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCsvSalesUpload}
                      className="hidden"
                    />
                  </label>
                  {sampleLog && (
                    <button
                      type="button"
                      onClick={() => setRawSettlement(sampleLog)}
                      className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-emerald-600"
                    >
                      Muat Contoh log.txt
                    </button>
                  )}
                </div>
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

        {/* TAB 5: INFO POTONGAN PLATFORM */}
        {tab === "fees" && (
          <div className="space-y-6">
            <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700">
              <strong>Info Potongan Platform:</strong> Panduan lengkap tarif komisi & biaya admin terbaru untuk kategori <strong>Perlengkapan Rumah Tangga & Peralatan Dapur</strong> di TikTok Shop, Tokopedia, dan Shopee.
            </div>

            {/* Tabel Perbandingan Lengkap */}
            <div className="bg-white shadow-sm border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-bold text-slate-900">Perbandingan Lengkap Potongan per Platform</h2>
                <p className="text-xs text-slate-500">Semua persentase dihitung dari (Harga Asli - Diskon Penjual)</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">Komponen Biaya</th>
                      <th className="px-5 py-3.5 text-emerald-700">TikTok Shop</th>
                      <th className="px-5 py-3.5 text-sky-700">Tokopedia</th>
                      <th className="px-5 py-3.5 text-orange-700">Shopee (Non-Star / Star)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">Komisi Platform Dasar</td>
                      <td className="px-5 py-3.5">2,5% – 12%+ <span className="text-slate-400">(umumnya 10%)</span></td>
                      <td className="px-5 py-3.5">8,0% – 10,2% <span className="text-slate-400">(Dapur: 4% – 8,5%)</span></td>
                      <td className="px-5 py-3.5">6,5% – 10,0% <span className="text-slate-400">(umumnya 10%)</span></td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">Komisi Dinamis / Gratis Ongkir</td>
                      <td className="px-5 py-3.5">6,0% – 8,0% <span className="text-slate-400">(Maks. Rp60.000/item)</span></td>
                      <td className="px-5 py-3.5">8,0% <span className="text-slate-400">(Maks. Rp60.000/item)</span></td>
                      <td className="px-5 py-3.5">Opsional (+4% jika ikut XTRA)</td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">Biaya Layanan Logistik</td>
                      <td className="px-5 py-3.5 text-rose-600 font-medium">~8,81% <span className="text-slate-400">(sesuai log.txt)</span></td>
                      <td className="px-5 py-3.5 text-slate-500">Mengikuti skema pengiriman</td>
                      <td className="px-5 py-3.5 text-slate-500">Sudah termasuk / sesuai kurir</td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">Biaya Proses Pesanan</td>
                      <td className="px-5 py-3.5 font-medium">Rp1.250 / transaksi</td>
                      <td className="px-5 py-3.5 font-medium">Rp1.250 <span className="text-slate-400">(jika berlaku)</span></td>
                      <td className="px-5 py-3.5 font-medium">~Rp1.250 / transaksi</td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">Program Promo Tambahan</td>
                      <td className="px-5 py-3.5 text-slate-600">GMV Max / Growth Xtra</td>
                      <td className="px-5 py-3.5 text-slate-600">Power Merchant dilebur ke Reguler</td>
                      <td className="px-5 py-3.5 text-slate-600">Gratis Ongkir XTRA / Cashback XTRA</td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-slate-900">Estimasi Total Potongan</td>
                      <td className="px-5 py-3.5 font-bold text-emerald-700">~26,81% + Rp1.250</td>
                      <td className="px-5 py-3.5 font-bold text-sky-700">~12% – 18%</td>
                      <td className="px-5 py-3.5 font-bold text-orange-700">~10% – 14% + Rp1.250</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Rincian Sub-Kategori Prabotan & Simulasi */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-slate-900">Tarif Komisi Dinamis per Sub-Kategori Prabotan</h3>
                <div className="space-y-2 text-xs">
                  {[
                    { name: "Perlengkapan Rumah Tangga (Umum)", rate: "8,00%" },
                    { name: "Peralatan Dapur (Wajan, Sutil, Gelas)", rate: "8,00%" },
                    { name: "Tekstil & Perabot Rumah Tangga", rate: "8,00%" },
                    { name: "Perbaikan Rumah / Perkakas", rate: "7,00% – 7,50%" },
                    { name: "Furnitur", rate: "6,50%" },
                    { name: "Alat Rumah Tangga Standar", rate: "6,00%" },
                  ].map((cat) => (
                    <div key={cat.name} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg">
                      <span className="text-slate-700 font-medium">{cat.name}</span>
                      <span className="font-bold text-emerald-700">{cat.rate}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white shadow-sm border border-slate-200 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-slate-900">Simulasi Cepat: Jual Barang Rp50.000</h3>
                <p className="text-xs text-slate-500">Perkiraan uang bersih yang diterima sebelum dikurangi modal barang:</p>
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-emerald-800">TikTok Shop (~26,81% + Rp1.250)</div>
                      <div className="text-emerald-700">Potongan: -Rp14.655</div>
                    </div>
                    <div className="text-base font-bold text-emerald-800">Rp35.345</div>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-sky-800">Tokopedia (~16,5%)</div>
                      <div className="text-sky-700">Potongan: -Rp8.250</div>
                    </div>
                    <div className="text-base font-bold text-sky-800">Rp41.750</div>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-orange-800">Shopee (14% + Rp1.250)</div>
                      <div className="text-orange-700">Potongan: -Rp8.250</div>
                    </div>
                    <div className="text-base font-bold text-orange-800">Rp41.750</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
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

      {/* Fee & Tax Settings Modal */}
      {showFeeSettings && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Pengaturan Pajak & Potongan</h3>
              <button
                onClick={() => setShowFeeSettings(false)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm"
              >
                Tutup
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-600">Preset Kategori Prabotan (Terbaru):</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setFeeSettings({
                      tiktokPlatformPct: 10,
                      tiktokDynamicPct: 8,
                      tiktokLogisticsPct: 8.81,
                      taxOtherPct: 0,
                      tiktokFixedFee: 1250,
                      tokpedPct: 16.5,
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium"
                >
                  TikTok (Rumah & Dapur)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFeeSettings({
                      ...feeSettings,
                      tokpedPct: 16.5,
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-medium"
                >
                  Tokopedia (8.5% + Dinamis 8%)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFeeSettings({
                      ...feeSettings,
                      tokpedPct: 14,
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-medium"
                >
                  Shopee (Admin 10% + XTRA 4%)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Komisi Platform TikTok (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={feeSettings.tiktokPlatformPct}
                  onChange={(e) => setFeeSettings({ ...feeSettings, tiktokPlatformPct: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Komisi Dinamis (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={feeSettings.tiktokDynamicPct}
                  onChange={(e) => setFeeSettings({ ...feeSettings, tiktokDynamicPct: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Layanan Logistik (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={feeSettings.tiktokLogisticsPct}
                  onChange={(e) => setFeeSettings({ ...feeSettings, tiktokLogisticsPct: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Pajak / PPN & Lainnya (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={feeSettings.taxOtherPct}
                  onChange={(e) => setFeeSettings({ ...feeSettings, taxOtherPct: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Biaya Proses Tetap (Rp)</label>
                <input
                  type="number"
                  value={feeSettings.tiktokFixedFee}
                  onChange={(e) => setFeeSettings({ ...feeSettings, tiktokFixedFee: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Potongan Tokopedia (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={feeSettings.tokpedPct}
                  onChange={(e) => setFeeSettings({ ...feeSettings, tokpedPct: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setShowFeeSettings(false);
                  showToast("Pengaturan pajak & potongan diterapkan!");
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-white font-semibold text-sm"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Asisten AI Button */}
      <button
        onClick={() => setAiOpen(!aiOpen)}
        className="fixed bottom-20 md:bottom-6 right-6 z-40 px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg flex items-center gap-2 transition"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        Asisten AI
      </button>

      {/* Asisten AI Drawer */}
      {aiOpen && (
        <div className="fixed bottom-32 md:bottom-20 right-6 z-50 w-[90vw] max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-emerald-500 text-white flex items-center justify-between">
            <div>
              <div className="font-bold text-sm">Asisten Toko AI</div>
              <div className="text-[11px] text-emerald-100">Tanya stok, untung, atau buat deskripsi</div>
            </div>
            <button onClick={() => setAiOpen(false)} className="text-xs px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700">
              Tutup
            </button>
          </div>
          <div className="p-3 space-y-2 max-h-72 overflow-y-auto bg-slate-50 text-xs">
            {aiMessages.length === 0 && (
              <div className="space-y-2">
                <p className="text-slate-500">Coba klik salah satu pertanyaan cepat:</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Barang apa yang paling untung?",
                    "Cek stok yang menipis",
                    "Buatkan deskripsi Wajan untuk TikTok",
                  ].map((q) => (
                    <button
                      key={q}
                      onClick={() => handleAskAi(q)}
                      className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:bg-emerald-50 text-slate-700 text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {aiMessages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-emerald-500 text-white ml-6"
                    : "bg-white border border-slate-200 text-slate-800 mr-6"
                }`}
              >
                {m.text}
              </div>
            ))}
            {aiLoading && <div className="text-slate-400 italic">AI sedang berpikir...</div>}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAi();
            }}
            className="p-2 border-t border-slate-200 bg-white flex gap-2"
          >
            <input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Tanya apa saja..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="px-3 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-semibold"
            >
              Kirim
            </button>
          </form>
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

      {/* Restock Modal */}
      {restockItem && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleRestockSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-sm space-y-4"
          >
            <h3 className="text-lg font-bold">Restock: {restockItem.sku}</h3>
            <p className="text-xs text-slate-500">{restockItem.nama}</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Jumlah Masuk (pcs)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Harga Modal Supplier Terbaru (Rp)
                </label>
                <input
                  type="number"
                  value={restockNewModal}
                  onChange={(e) => setRestockNewModal(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 text-white font-semibold text-sm"
              >
                Simpan Restock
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

