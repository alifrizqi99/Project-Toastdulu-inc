"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/utils";
import { FinanceChartTransaction } from "@/actions/finance";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  BarChart3,
  PieChart as PieChartIcon,
  CalendarRange,
  ArrowLeft,
  Infinity as InfinityIcon,
} from "lucide-react";

interface FinanceChartClientProps {
  transactions: FinanceChartTransaction[];
}

const CATEGORY_LABELS: Record<string, string> = {
  PENJUALAN_SANDWICH: "Penjualan Sandwich",
  PEMBELIAN_BAHAN: "Pembelian Bahan Baku",
  OPERASIONAL: "Biaya Operasional",
  GAJI: "Gaji Karyawan",
  LAINNYA: "Lainnya",
};

const INCOME_COLORS = ["#10b981", "#059669", "#34d399", "#6ee7b7", "#047857"];
const EXPENSE_COLORS = ["#f43f5e", "#e11d48", "#fb7185", "#f97316", "#be123c"];

function formatCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] || category.replace(/_/g, " ");
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  return date.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
}

function formatMonthFullLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  return date.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

export function FinanceChartClient({ transactions }: FinanceChartClientProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [granularity, setGranularity] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const trx of transactions) {
      years.add(trx.transactionDate.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (selectedYear === "ALL") return transactions;
    return transactions.filter((trx) => trx.transactionDate.startsWith(selectedYear));
  }, [transactions, selectedYear]);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const trx of filteredTransactions) {
      if (trx.type === "INCOME") {
        totalIncome += trx.amount;
        incomeCount += 1;
      } else {
        totalExpense += trx.amount;
        expenseCount += 1;
      }
    }

    const netProfit = totalIncome - totalExpense;
    const profitMargin =
      totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0.0";

    return {
      totalIncome,
      totalExpense,
      netProfit,
      profitMargin,
      incomeCount,
      expenseCount,
      totalCount: filteredTransactions.length,
    };
  }, [filteredTransactions]);

  const monthlyData = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; count: number }
    >();

    for (const trx of filteredTransactions) {
      const monthKey = trx.transactionDate.slice(0, 7); // YYYY-MM
      const entry = map.get(monthKey) || { income: 0, expense: 0, count: 0 };
      if (trx.type === "INCOME") {
        entry.income += trx.amount;
      } else {
        entry.expense += trx.amount;
      }
      entry.count += 1;
      map.set(monthKey, entry);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, val]) => ({
        key: monthKey,
        label: formatMonthLabel(monthKey),
        fullLabel: formatMonthFullLabel(monthKey),
        income: val.income,
        expense: val.expense,
        net: val.income - val.expense,
        count: val.count,
      }));
  }, [filteredTransactions]);

  const yearlyData = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; count: number }
    >();

    for (const trx of filteredTransactions) {
      const yearKey = trx.transactionDate.slice(0, 4);
      const entry = map.get(yearKey) || { income: 0, expense: 0, count: 0 };
      if (trx.type === "INCOME") {
        entry.income += trx.amount;
      } else {
        entry.expense += trx.amount;
      }
      entry.count += 1;
      map.set(yearKey, entry);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([yearKey, val]) => ({
        key: yearKey,
        label: yearKey,
        fullLabel: `Tahun ${yearKey}`,
        income: val.income,
        expense: val.expense,
        net: val.income - val.expense,
        count: val.count,
      }));
  }, [filteredTransactions]);

  const chartSeries = granularity === "MONTHLY" ? monthlyData : yearlyData;

  const { incomeCategories, expenseCategories } = useMemo(() => {
    const incMap = new Map<string, number>();
    const expMap = new Map<string, number>();

    for (const trx of filteredTransactions) {
      if (trx.type === "INCOME") {
        incMap.set(trx.category, (incMap.get(trx.category) || 0) + trx.amount);
      } else {
        expMap.set(trx.category, (expMap.get(trx.category) || 0) + trx.amount);
      }
    }

    const toList = (m: Map<string, number>, total: number) =>
      Array.from(m.entries())
        .map(([category, amount]) => ({
          category,
          name: formatCategoryLabel(category),
          value: amount,
          percentage: total > 0 ? ((amount / total) * 100).toFixed(1) : "0.0",
        }))
        .sort((a, b) => b.value - a.value);

    return {
      incomeCategories: toList(incMap, summary.totalIncome),
      expenseCategories: toList(expMap, summary.totalExpense),
    };
  }, [filteredTransactions, summary.totalIncome, summary.totalExpense]);

  const monthlyTableRows = useMemo(() => [...monthlyData].reverse(), [monthlyData]);

  return (
    <>
      <Header
        title="Diagram Keuangan & Pendapatan"
        subtitle="Visualisasi akumulasi pemasukan, pengeluaran, dan laba bersih dari waktu ke waktu tanpa reset bulanan"
      />
      <div className="p-6 space-y-6 w-full">
        {/* Non-Resetting Info Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-600 shrink-0">
              <InfinityIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Riwayat Akumulatif (Tidak Tereset)
              </p>
              <p className="text-xs text-muted-foreground">
                Seluruh data pemasukan dan pengeluaran dari semua bulan tetap tersimpan di halaman ini untuk analisa jangka panjang.
              </p>
            </div>
          </div>
          <Link href="/finance" className="shrink-0">
            <Button variant="outline" size="sm" className="gap-2 w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4" />
              Keuangan Bulanan
            </Button>
          </Link>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">Filter Tahun:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Tahun (Akumulasi Total)</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-lg border bg-muted/40 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setGranularity("MONTHLY")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                granularity === "MONTHLY"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setGranularity("YEARLY")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                granularity === "YEARLY"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Per Tahun
            </button>
          </div>
        </div>

        {/* Cumulative KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Total Pemasukan {selectedYear === "ALL" ? "(Semua Waktu)" : `(${selectedYear})`}
              </span>
              <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600">
                <TrendingUp className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {formatRupiah(summary.totalIncome)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Dari {summary.incomeCount} transaksi pemasukan
              </p>
            </CardContent>
          </Card>

          <Card className="border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Total Pengeluaran {selectedYear === "ALL" ? "(Semua Waktu)" : `(${selectedYear})`}
              </span>
              <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600">
                <TrendingDown className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-rose-600">
                {formatRupiah(summary.totalExpense)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Dari {summary.expenseCount} transaksi pengeluaran
              </p>
            </CardContent>
          </Card>

          <Card className="border shadow-sm bg-gradient-to-br from-amber-500/10 to-transparent border-amber-500/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Laba Bersih Akumulatif
              </span>
              <div className="p-2 rounded-lg bg-amber-500/20 text-amber-600">
                <Wallet className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div
                className={`text-2xl font-bold ${
                  summary.netProfit >= 0 ? "text-amber-600" : "text-rose-600"
                }`}
              >
                {formatRupiah(summary.netProfit)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Margin keuntungan: {summary.profitMargin}% ({summary.totalCount} total transaksi)
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Bar + Line Diagram */}
        <Card className="border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-600" />
                Diagram Pemasukan, Pengeluaran & Laba Bersih
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Perbandingan arus kas {granularity === "MONTHLY" ? "bulanan" : "tahunan"} secara kronologis
              </p>
            </div>
          </CardHeader>
          <CardContent>
            {!isMounted ? (
              <div className="w-full h-80 flex items-center justify-center text-xs text-muted-foreground animate-pulse">
                Memuat diagram keuangan...
              </div>
            ) : chartSeries.length === 0 ? (
              <div className="w-full h-72 flex items-center justify-center text-xs text-muted-foreground">
                Belum ada data transaksi keuangan untuk ditampilkan.
              </div>
            ) : (
              <div className="w-full h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={chartSeries}
                    margin={{ top: 10, right: 16, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="label"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: "#e2e8f0" }}
                    />
                    <YAxis
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) =>
                        Math.abs(val) >= 1_000_000
                          ? `${(val / 1_000_000).toFixed(1)}jt`
                          : Math.abs(val) >= 1_000
                          ? `${(val / 1_000).toFixed(0)}rb`
                          : `${val}`
                      }
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [formatRupiah(value), name]}
                      labelStyle={{ fontWeight: 600, color: "#1e293b", marginBottom: 4 }}
                      contentStyle={{
                        borderRadius: "8px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="circle"
                      wrapperStyle={{ paddingBottom: 12, fontSize: "12px" }}
                    />
                    <Bar
                      name="Pemasukan"
                      dataKey="income"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={44}
                    />
                    <Bar
                      name="Pengeluaran"
                      dataKey="expense"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={44}
                    />
                    <Line
                      type="monotone"
                      name="Laba Bersih"
                      dataKey="net"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#f59e0b" }}
                      activeDot={{ r: 6 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category Breakdown Pie Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Income Breakdown */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-emerald-600" />
                Komposisi Pemasukan per Kategori
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isMounted ? (
                <div className="h-60 flex items-center justify-center text-xs text-muted-foreground animate-pulse">
                  Memuat diagram kategori...
                </div>
              ) : incomeCategories.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-muted-foreground">
                  Belum ada data pemasukan.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={incomeCategories}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {incomeCategories.map((entry, idx) => (
                            <Cell
                              key={entry.category}
                              fill={INCOME_COLORS[idx % INCOME_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatRupiah(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5">
                    {incomeCategories.map((item, idx) => (
                      <div key={item.category} className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: INCOME_COLORS[idx % INCOME_COLORS.length] }}
                          />
                          <span className="truncate font-medium text-foreground">{item.name}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-semibold text-emerald-600">
                            {formatRupiah(item.value)}
                          </span>
                          <span className="text-muted-foreground ml-1.5">({item.percentage}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Expense Breakdown */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-rose-600" />
                Komposisi Pengeluaran per Kategori
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isMounted ? (
                <div className="h-60 flex items-center justify-center text-xs text-muted-foreground animate-pulse">
                  Memuat diagram kategori...
                </div>
              ) : expenseCategories.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-muted-foreground">
                  Belum ada data pengeluaran.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expenseCategories}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {expenseCategories.map((entry, idx) => (
                            <Cell
                              key={entry.category}
                              fill={EXPENSE_COLORS[idx % EXPENSE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatRupiah(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5">
                    {expenseCategories.map((item, idx) => (
                      <div key={item.category} className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: EXPENSE_COLORS[idx % EXPENSE_COLORS.length] }}
                          />
                          <span className="truncate font-medium text-foreground">{item.name}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-semibold text-rose-600">
                            {formatRupiah(item.value)}
                          </span>
                          <span className="text-muted-foreground ml-1.5">({item.percentage}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Monthly Breakdown Summary Table */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Rekapitulasi Pemasukan & Pengeluaran per Bulan
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periode Bulan</TableHead>
                  <TableHead className="text-center">Jumlah Transaksi</TableHead>
                  <TableHead className="text-right">Total Pemasukan</TableHead>
                  <TableHead className="text-right">Total Pengeluaran</TableHead>
                  <TableHead className="text-right">Laba / Rugi Bersih</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthlyTableRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Belum ada riwayat transaksi keuangan.
                    </TableCell>
                  </TableRow>
                ) : (
                  monthlyTableRows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="font-medium capitalize">{row.fullLabel}</TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        {row.count} transaksi
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600">
                        {formatRupiah(row.income)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-rose-600">
                        {formatRupiah(row.expense)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-bold ${
                          row.net >= 0 ? "text-amber-600" : "text-rose-600"
                        }`}
                      >
                        {row.net >= 0 ? "+" : ""}
                        {formatRupiah(row.net)}
                      </TableCell>
                      <TableCell className="text-center">
                        {row.net > 0 ? (
                          <Badge variant="success" className="text-[10px]">
                            Surplus
                          </Badge>
                        ) : row.net < 0 ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Defisit
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Impas
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
