"use client";

import { useState } from "react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { exportToExcel, exportToPDF, ReportType } from "@/lib/export-utils";
import { generateReportDatasetAction } from "@/actions/reports";
import {
  FileSpreadsheet,
  FileText,
  Package,
  ShoppingCart,
  CookingPot,
  TrendingUp,
  TrendingDown,
  Scale,
  Users,
  Layers,
  Loader2,
  Filter,
} from "lucide-react";

interface ReportsClientProps {
  categories: { id: number; name: string }[];
  suppliers: { id: number; name: string }[];
}

export function ReportsClient({ categories, suppliers }: ReportsClientProps) {
  const { success, error } = useToast();
  const [downloading, setDownloading] = useState<string | null>(null);

  // Filter states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [supplierId, setSupplierId] = useState<string>("");

  const reportCards: {
    title: string;
    desc: string;
    icon: typeof Package;
    type: ReportType;
  }[] = [
    {
      title: "Laporan Persediaan & Nilai Stok",
      desc: "Rekapitulasi sisa persediaan seluruh bahan, status minimum stok, dan total valuasi aset stok.",
      icon: Package,
      type: "inventory",
    },
    {
      title: "Laporan Pengadaan / Pembelian",
      desc: "Riwayat pengadaan bahan baku berdasarkan rentang waktu, supplier, dan rincian harga beli.",
      icon: ShoppingCart,
      type: "purchases",
    },
    {
      title: "Laporan Pemakaian Bahan",
      desc: "Rincian konsumsi bahan baku produksi untuk memantau efisiensi operasional.",
      icon: CookingPot,
      type: "usages",
    },
    {
      title: "Laporan Mitra Supplier",
      desc: "Daftar seluruh mitra supplier, kontak, evaluasi rating keandalan, dan total transaksi PO.",
      icon: Users,
      type: "suppliers",
    },
    {
      title: "Laporan Arus Kas & Pemasukan",
      desc: "Total pemasukan dari penjualan sandwich harian dan transaksi catering usaha.",
      icon: TrendingUp,
      type: "income",
    },
    {
      title: "Laporan Rekapitulasi Pengeluaran",
      desc: "Total biaya operasional, pembelian bahan dari supplier, dan beban usaha lainnya.",
      icon: TrendingDown,
      type: "expense",
    },
    {
      title: "Laporan Laba / Rugi Sederhana",
      desc: "Perbandingan pemasukan vs pengeluaran periode aktif (atau sesuai filter tanggal) untuk mengevaluasi profitabilitas.",
      icon: Scale,
      type: "profit-loss",
    },
    {
      title: "Laporan Keseluruhan",
      desc: "Rekap lengkap seluruh modul (stok, supplier, pembelian, pemakaian, serta pemasukan & pengeluaran akumulatif tanpa reset).",
      icon: Layers,
      type: "overall",
    },
  ];

  const getFilters = () => ({
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    categoryId: categoryId ? Number(categoryId) : undefined,
    supplierId: supplierId ? Number(supplierId) : undefined,
  });

  const handleExportExcel = async (type: ReportType, title: string) => {
    try {
      setDownloading(`${type}-excel`);
      const res = await generateReportDatasetAction(type, getFilters());
      if (!res.success || !res.data) {
        error("Export Gagal", res.error || "Gagal memuat data laporan");
        return;
      }
      await exportToExcel(type, res.data);
      success("Export Excel Berhasil", `${title} telah diunduh dalam format .xlsx`);
    } catch (err) {
      console.error(err);
      error("Export Gagal", "Terjadi kesalahan saat mengekspor data Excel");
    } finally {
      setDownloading(null);
    }
  };

  const handleExportPDF = async (type: ReportType, title: string) => {
    try {
      setDownloading(`${type}-pdf`);
      const res = await generateReportDatasetAction(type, getFilters());
      if (!res.success || !res.data) {
        error("Export Gagal", res.error || "Gagal memuat data laporan");
        return;
      }
      exportToPDF(type, res.data);
      success("Export PDF Berhasil", `${title} telah diunduh dalam format .pdf`);
    } catch (err) {
      console.error(err);
      error("Export Gagal", "Terjadi kesalahan saat membuat file PDF");
    } finally {
      setDownloading(null);
    }
  };

  const handleResetFilters = () => {
    setStartDate("");
    setEndDate("");
    setCategoryId("");
    setSupplierId("");
  };

  return (
    <>
      <Header
        title="Laporan & Ekspor Data"
        subtitle="Unduh dan cetak laporan stok, pengadaan, pemakaian, dan keuangan langsung dari database"
      />
      <div className="p-6 space-y-6 w-full">
        {/* Global Filters */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-amber-600" />
                <CardTitle className="text-sm">Filter Parameter Laporan</CardTitle>
              </div>
              {(startDate || endDate || categoryId || supplierId) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="text-xs h-7 text-muted-foreground hover:text-foreground"
                >
                  Reset Filter
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="rep-start" className="text-xs">
                  Dari Tanggal
                </Label>
                <Input
                  id="rep-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-end" className="text-xs">
                  Sampai Tanggal
                </Label>
                <Input
                  id="rep-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-cat" className="text-xs">
                  Kategori Bahan (Laporan Stok)
                </Label>
                <select
                  id="rep-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Semua Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-sup" className="text-xs">
                  Supplier (Laporan Pembelian & Supplier)
                </Label>
                <select
                  id="rep-sup"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Semua Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Report Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reportCards.map((card, idx) => {
            const Icon = card.icon;
            const isExcelLoading = downloading === `${card.type}-excel`;
            const isPdfLoading = downloading === `${card.type}-pdf`;

            return (
              <Card
                key={idx}
                className="flex flex-col justify-between hover:shadow-md transition-shadow border"
              >
                <CardHeader>
                  <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-2">
                    <Icon className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base">{card.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed mt-1">
                    {card.desc}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center gap-2 pt-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={downloading !== null}
                      onClick={() => handleExportExcel(card.type, card.title)}
                      className="flex-1 gap-1.5 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-950/50"
                    >
                      {isExcelLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      )}
                      Export Excel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={downloading !== null}
                      onClick={() => handleExportPDF(card.type, card.title)}
                      className="flex-1 gap-1.5 text-xs text-rose-700 hover:bg-rose-50 border-rose-200 dark:text-rose-400 dark:border-rose-800 dark:hover:bg-rose-950/50"
                    >
                      {isPdfLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      Export PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
