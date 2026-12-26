import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/utils";
import { getDashboardData } from "@/services/dashboard-service";
import {
  Package,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  ShoppingCart,
  CookingPot,
  CheckCircle2,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { summary, lowStockItems, recentTransactions, recentPurchases, recentUsages } =
    await getDashboardData();

  const isProfitable = summary.netProfit >= 0;

  const stats = [
    {
      title: "Total Bahan Baku",
      value: `${summary.totalIngredients} Jenis`,
      description: `Nilai persediaan: ${formatRupiah(summary.totalStockValue)}`,
      icon: Package,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-950/50",
    },
    {
      title: "Stok Menipis",
      value: `${summary.lowStockCount} Bahan`,
      description:
        summary.lowStockCount > 0
          ? "Perlu segera restock bahan baku"
          : "Seluruh stok dalam kondisi aman",
      icon: AlertTriangle,
      color:
        summary.lowStockCount > 0
          ? "text-amber-600 bg-amber-50 dark:bg-amber-950/50"
          : "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50",
      badge: summary.lowStockCount > 0 ? "Perhatian" : "Aman",
      badgeVariant: (summary.lowStockCount > 0 ? "warning" : "success") as "warning" | "success",
    },
    {
      title: "Total Pemasukan",
      value: formatRupiah(summary.totalIncome),
      description: `Periode ${summary.financePeriodLabel}`,
      icon: TrendingUp,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50",
    },
    {
      title: "Total Pengeluaran",
      value: formatRupiah(summary.totalExpense),
      description: `Periode ${summary.financePeriodLabel}`,
      icon: TrendingDown,
      color: "text-rose-600 bg-rose-50 dark:bg-rose-950/50",
    },
  ];

  return (
    <>
      <Header
        title="Ringkasan Operasional"
        subtitle="Pantau persediaan bahan, transaksi kas, dan performa keuangan TOAST,inc secara real-time"
      />

      <div className="p-4 lg:p-5 flex flex-col gap-3 lg:h-[calc(100vh-4rem)] lg:overflow-hidden w-full">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
          {stats.map((item, index) => {
            const Icon = item.icon;
            return (
              <Card key={index} className="border shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between px-4 pt-3 pb-1 space-y-0">
                  <span className="text-xs font-medium text-muted-foreground">
                    {item.title}
                  </span>
                  <div className={`p-1.5 rounded-lg ${item.color}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-3 pt-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xl font-bold tracking-tight text-foreground">
                      {item.value}
                    </div>
                    {item.badge && (
                      <Badge variant={item.badgeVariant} className="text-[10px] shrink-0">
                        {item.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Profit / Loss Banner */}
        <Card className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-amber-500/20 shrink-0">
          <CardContent className="px-4 py-2.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-foreground">
                  Estimasi Laba Bersih Operasional ({summary.financePeriodLabel})
                </h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Perhitungan Laba Sederhana = Total Pemasukan ({formatRupiah(summary.totalIncome)}) − Total Pengeluaran ({formatRupiah(summary.totalExpense)})
              </p>
            </div>
            <div className="text-left md:text-right flex md:flex-col items-baseline md:items-end gap-3 md:gap-0">
              <div
                className={`text-2xl font-extrabold leading-tight ${
                  isProfitable ? "text-amber-600" : "text-rose-600"
                }`}
              >
                {formatRupiah(summary.netProfit)}
              </div>
              <span
                className={`text-[11px] font-medium ${
                  isProfitable ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {isProfitable
                  ? "✓ Arus Kas Surplus (Kondisi Keuangan Sehat)"
                  : "⚠ Arus Kas Defisit (Periksa Pengeluaran)"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 2x2 Grid Section: Low Stock, Recent Transactions, Purchases & Usages */}
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-2 gap-3 flex-1 min-h-0">
          {/* Low Stock Items */}
          <Card className="flex flex-col min-h-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 shrink-0 space-y-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    Peringatan Stok Menipis
                  </CardTitle>
                  <CardDescription className="text-[11px] mt-0.5 truncate">
                    Bahan dengan stok saat ini kurang dari atau sama dengan batas minimum
                  </CardDescription>
                </div>
                <Badge
                  variant={summary.lowStockCount > 0 ? "destructive" : "success"}
                  className="text-[11px] shrink-0"
                >
                  {summary.lowStockCount} Bahan
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-2.5 pt-0 flex-1 min-h-0 flex flex-col justify-between gap-2">
              {lowStockItems.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>Semua bahan baku dalam status stok aman di atas batas minimum.</span>
                </div>
              ) : (
                <div className="divide-y flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {lowStockItems.map((item) => (
                    <div
                      key={item.id}
                      className="py-1.5 flex items-center justify-between first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-medium text-foreground truncate">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.category} • Min. Stok: {item.minStock} {item.unit}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-rose-600">
                          {item.currentStock} {item.unit}
                        </p>
                        <span className="text-[10px] text-amber-600 font-medium">
                          Perlu Restock
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-1.5 border-t flex justify-end shrink-0">
                <Link href="/purchases">
                  <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-xs text-amber-600 hover:text-amber-700">
                    Restock Bahan Segera
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Recent Activity: Transactions */}
          <Card className="flex flex-col min-h-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 shrink-0 space-y-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm">Aktivitas Transaksi Terbaru</CardTitle>
                  <CardDescription className="text-[11px] mt-0.5 truncate">
                    Arus kas masuk dan keluar yang tercatat di database
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-2.5 pt-0 flex-1 min-h-0 flex flex-col justify-between gap-2">
              {recentTransactions.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center text-xs text-muted-foreground">
                  Belum ada transaksi yang tercatat di database.
                </div>
              ) : (
                <div className="divide-y flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {recentTransactions.map((trx) => {
                    const isIncome = trx.type === "INCOME";
                    const formattedDate = new Date(trx.transactionDate).toLocaleDateString(
                      "id-ID",
                      { day: "numeric", month: "short", year: "numeric" }
                    );

                    return (
                      <div
                        key={trx.id}
                        className="py-1.5 flex items-center justify-between first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div
                            className={`p-1.5 rounded-full shrink-0 ${
                              isIncome
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40"
                                : "bg-rose-50 text-rose-600 dark:bg-rose-950/40"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">
                              {trx.description || trx.category}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {trx.transactionNumber} • {formattedDate}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`text-xs font-semibold ${
                              isIncome ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {isIncome ? "+" : "−"} {formatRupiah(trx.amount)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="pt-1.5 border-t flex justify-end shrink-0">
                <Link href="/finance">
                  <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-xs text-amber-600 hover:text-amber-700">
                    Buka Riwayat Keuangan
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Recent Purchases */}
          <Card className="flex flex-col min-h-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 shrink-0 space-y-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-emerald-600 shrink-0" />
                    Riwayat Pembelian Terbaru
                  </CardTitle>
                  <CardDescription className="text-[11px] mt-0.5 truncate">
                    Faktur pengadaan bahan baku dari supplier
                  </CardDescription>
                </div>
                <Badge variant="default" className="text-[11px] shrink-0">
                  {summary.totalPurchases} Total PO
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-2.5 pt-0 flex-1 min-h-0 flex flex-col justify-between gap-2">
              {recentPurchases.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center text-xs text-muted-foreground">
                  Belum ada riwayat pembelian tercatat.
                </div>
              ) : (
                <div className="divide-y flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {recentPurchases.map((p) => {
                    const dateFormatted = new Date(p.purchaseDate).toLocaleDateString(
                      "id-ID",
                      { day: "numeric", month: "short", year: "numeric" }
                    );

                    return (
                      <div
                        key={p.id}
                        className="py-1.5 flex items-center justify-between first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-medium text-foreground truncate">{p.supplierName}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {p.invoiceNumber} • {dateFormatted} • {p.itemCount} item bahan
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold text-foreground">
                            {formatRupiah(p.totalAmount)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="pt-1.5 border-t flex justify-end shrink-0">
                <Link href="/purchases">
                  <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-xs text-amber-600 hover:text-amber-700">
                    Kelola Pembelian
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Recent Usages */}
          <Card className="flex flex-col min-h-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 shrink-0 space-y-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CookingPot className="w-4 h-4 text-orange-600 shrink-0" />
                    Riwayat Pemakaian Bahan Terbaru
                  </CardTitle>
                  <CardDescription className="text-[11px] mt-0.5 truncate">
                    Log penggunaan persediaan bahan untuk pembuatan menu
                  </CardDescription>
                </div>
                <Badge variant="default" className="text-[11px] shrink-0">
                  {summary.totalUsages} Total Log
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-2.5 pt-0 flex-1 min-h-0 flex flex-col justify-between gap-2">
              {recentUsages.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center text-xs text-muted-foreground">
                  Belum ada riwayat pemakaian bahan tercatat.
                </div>
              ) : (
                <div className="divide-y flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {recentUsages.map((u) => {
                    const dateFormatted = new Date(u.usageDate).toLocaleDateString(
                      "id-ID",
                      { day: "numeric", month: "short", year: "numeric" }
                    );

                    const itemsSummary = u.items
                      .map((it) => `${it.ingredientName} (${it.quantity} ${it.unitSymbol})`)
                      .join(", ");

                    return (
                      <div
                        key={u.id}
                        className="py-1.5 flex items-center justify-between first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-medium text-foreground truncate">
                            {u.notes || u.usageNumber}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {itemsSummary || "Pemakaian bahan baku"}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] text-muted-foreground">{dateFormatted}</span>
                          <p className="text-[10px] font-mono font-medium text-amber-600">
                            {u.usageNumber}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="pt-1.5 border-t flex justify-end shrink-0">
                <Link href="/usages">
                  <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-xs text-amber-600 hover:text-amber-700">
                    Kelola Pemakaian
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
