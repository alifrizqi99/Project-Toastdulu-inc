"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/layout/auth-context";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/utils";
import {
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Eye,
  Edit2,
  Trash2,
  Receipt,
  Loader2,
  CalendarClock,
  BarChart3,
  RotateCcw,
} from "lucide-react";
import {
  TransactionView,
  createTransactionAction,
  updateTransactionAction,
  deleteTransactionAction,
  resetFinanceAction,
} from "@/actions/finance";

interface FinanceClientProps {
  initialTransactions: TransactionView[];
  periodLabel: string;
  periodKey: string;
  initialLastResetLabel: string | null;
}

export function FinanceClient({
  initialTransactions,
  periodLabel,
  periodKey,
  initialLastResetLabel,
}: FinanceClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { success, error } = useToast();
  const isAdmin = user?.role === "ADMIN";

  const [transactions, setTransactions] = useState<TransactionView[]>(initialTransactions);
  const [lastResetLabel, setLastResetLabel] = useState<string | null>(initialLastResetLabel);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  useEffect(() => {
    setTransactions(initialTransactions);
  }, [initialTransactions]);

  useEffect(() => {
    setLastResetLabel(initialLastResetLabel);
  }, [initialLastResetLabel]);

  // Auto-refresh when the calendar month rolls over while the page is open
  useEffect(() => {
    const checkMonthRollover = () => {
      const now = new Date();
      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      if (currentMonthKey !== periodKey) {
        router.refresh();
      }
    };

    const interval = setInterval(checkMonthRollover, 60_000);
    window.addEventListener("focus", checkMonthRollover);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkMonthRollover);
    };
  }, [periodKey, router]);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionView | null>(null);

  // Form state
  const [trxNumber, setTrxNumber] = useState("");
  const [trxDate, setTrxDate] = useState(new Date().toISOString().slice(0, 10));
  const [trxCategory, setTrxCategory] = useState("PENJUALAN_SANDWICH");
  const [trxDesc, setTrxDesc] = useState("");
  const [trxAmount, setTrxAmount] = useState<number | "">("");

  const formatAmountInput = (val: number | "") => {
    if (val === "") return "";
    return val.toLocaleString("id-ID");
  };

  const handleAmountChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    setTrxAmount(digitsOnly ? Number(digitsOnly) : "");
  };

  // Live financial statistics purely from database transactions
  const totalIncome = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((acc, curr) => acc + curr.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((acc, curr) => acc + curr.amount, 0);
  const netProfit = totalIncome - totalExpense;
  const profitMargin =
    totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0.0";

  const handleOpenAddModal = (type: "INCOME" | "EXPENSE") => {
    setModalType(type);
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    setTrxNumber(`TRX-${todayStr}-${randomSuffix}`);
    setTrxDate(new Date().toISOString().slice(0, 10));
    setTrxCategory(type === "INCOME" ? "PENJUALAN_SANDWICH" : "OPERASIONAL");
    setTrxDesc("");
    setTrxAmount("");
    setIsAddModalOpen(true);
  };

  const handleOpenDetail = (trx: TransactionView) => {
    setSelectedTransaction(trx);
    setIsDetailModalOpen(true);
  };

  const handleOpenEdit = (trx: TransactionView) => {
    if (trx.purchaseId) {
      error(
        "Transaksi Terhubung PO",
        "Transaksi ini dibuat otomatis dari Pembelian. Silakan ubah melalui menu Pembelian."
      );
      return;
    }
    setSelectedTransaction(trx);
    setTrxNumber(trx.transactionNumber);
    setTrxDate(trx.transactionDate);
    setTrxCategory(trx.category);
    setTrxDesc(trx.description);
    setTrxAmount(trx.amount);
    setModalType(trx.type);
    setIsEditModalOpen(true);
  };

  const handleOpenDelete = (trx: TransactionView) => {
    if (trx.purchaseId) {
      error(
        "Transaksi Terhubung PO",
        "Transaksi ini dibuat otomatis dari Pembelian. Silakan batalkan melalui menu Pembelian."
      );
      return;
    }
    setSelectedTransaction(trx);
    setIsDeleteModalOpen(true);
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trxNumber.trim()) {
      error("Gagal", "Nomor transaksi wajib diisi");
      return;
    }
    if (!trxDesc.trim()) {
      error("Gagal", "Keterangan transaksi wajib diisi");
      return;
    }
    const amountVal = Number(trxAmount);
    if (!amountVal || amountVal <= 0) {
      error("Gagal", "Nominal transaksi harus lebih dari 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createTransactionAction({
        transactionNumber: trxNumber,
        type: modalType,
        category: trxCategory,
        amount: amountVal,
        transactionDate: trxDate,
        description: trxDesc,
      });

      if (!res.success || !res.data) {
        error("Gagal Menyimpan", res.error || "Terjadi kesalahan");
        return;
      }

      const isCurrentMonth = res.data.transactionDate.startsWith(periodKey);
      if (isCurrentMonth) {
        setTransactions((prev) => [res.data!, ...prev]);
      }
      setIsAddModalOpen(false);
      success(
        modalType === "INCOME" ? "Pemasukan Dicatat" : "Pengeluaran Dicatat",
        isCurrentMonth
          ? `Transaksi ${res.data.transactionNumber} senilai ${formatRupiah(amountVal)} tersimpan di database.`
          : `Transaksi ${res.data.transactionNumber} tersimpan untuk periode lain dan tercatat di Diagram Keuangan.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTransaction) return;

    const amountVal = Number(trxAmount);
    if (!amountVal || amountVal <= 0) {
      error("Gagal", "Nominal transaksi harus lebih dari 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateTransactionAction(selectedTransaction.id, {
        transactionNumber: trxNumber,
        type: modalType,
        category: trxCategory,
        amount: amountVal,
        transactionDate: trxDate,
        description: trxDesc,
      });

      if (!res.success || !res.data) {
        error("Gagal Memperbarui", res.error || "Terjadi kesalahan");
        return;
      }

      const updatedItem = res.data;
      const isCurrentMonth = updatedItem.transactionDate.startsWith(periodKey);
      setTransactions((prev) =>
        isCurrentMonth
          ? prev.map((t) => (t.id === selectedTransaction.id ? updatedItem : t))
          : prev.filter((t) => t.id !== selectedTransaction.id)
      );
      setIsEditModalOpen(false);
      success(
        "Transaksi Diperbarui",
        isCurrentMonth
          ? `Data ${updatedItem.transactionNumber} berhasil diperbarui.`
          : `Data ${updatedItem.transactionNumber} dipindahkan ke periode tanggal barunya (lihat di Diagram Keuangan).`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedTransaction) return;
    setIsSubmitting(true);
    try {
      const res = await deleteTransactionAction(selectedTransaction.id);
      if (!res.success) {
        error("Gagal Menghapus", res.error || "Tidak dapat menghapus transaksi");
        setIsDeleteModalOpen(false);
        return;
      }

      setTransactions((prev) => prev.filter((t) => t.id !== selectedTransaction.id));
      setIsDeleteModalOpen(false);
      success(
        "Transaksi Dihapus",
        `Transaksi ${selectedTransaction.transactionNumber} telah dihapus.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsSubmitting(true);
    try {
      const res = await resetFinanceAction();
      if (!res.success) {
        error("Gagal Mereset", res.error || "Tidak dapat mereset data keuangan");
        setIsResetModalOpen(false);
        return;
      }

      setTransactions([]);
      setLastResetLabel(res.lastResetLabel || null);
      setIsResetModalOpen(false);
      success(
        "Keuangan Direset",
        "Ringkasan keuangan bulan ini berhasil direset ke Rp 0. Riwayat tetap tersimpan di Diagram Keuangan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTransactions = transactions.filter((trx) => {
    const matchesSearch =
      trx.transactionNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      trx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      trx.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === "ALL" || trx.type === typeFilter;

    return matchesSearch && matchesType;
  });

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter]);

  const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE) || 1;
  const paginatedTransactions = filteredTransactions.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <>
      <Header
        title="Manajemen Keuangan & Arus Kas"
        subtitle="Pantau pemasukan, pengeluaran operasional, integrasi pembelian bahan, dan perhitungan laba/rugi"
      />
      <div className="p-6 space-y-6 w-full">
        {/* Monthly Reset Info Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-600 shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Periode Aktif: {periodLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                Ringkasan keuangan pada halaman ini otomatis tereset ke Rp 0 setiap pergantian bulan. Riwayat keseluruhan tetap tersimpan di Diagram Keuangan.
              </p>
              {lastResetLabel && (
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mt-1">
                  Terakhir direset manual oleh Admin: {lastResetLabel}
                </p>
              )}
            </div>
          </div>
          <Link href="/finance-chart" className="shrink-0">
            <Button variant="outline" size="sm" className="gap-2 w-full sm:w-auto">
              <BarChart3 className="w-4 h-4 text-amber-600" />
              Lihat Diagram Keseluruhan
            </Button>
          </Link>
        </div>

        {/* Finance KPI cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Total Pemasukan
              </span>
              <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600">
                <TrendingUp className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {formatRupiah(totalIncome)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Akumulasi penjualan & pendapatan
              </p>
            </CardContent>
          </Card>

          <Card className="border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Total Pengeluaran
              </span>
              <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600">
                <TrendingDown className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-rose-600">
                {formatRupiah(totalExpense)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Termasuk pengadaan bahan & operasional
              </p>
            </CardContent>
          </Card>

          <Card className="border shadow-sm bg-gradient-to-br from-amber-500/10 to-transparent border-amber-500/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Laba Bersih (Net Profit)
              </span>
              <div className="p-2 rounded-lg bg-amber-500/20 text-amber-600">
                <Wallet className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div
                className={`text-2xl font-bold ${
                  netProfit >= 0 ? "text-amber-600" : "text-rose-600"
                }`}
              >
                {formatRupiah(netProfit)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Margin keuntungan: {profitMargin}%
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Cari nomor transaksi / deskripsi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Tipe Arus Kas</option>
              <option value="INCOME">Pemasukan (Income)</option>
              <option value="EXPENSE">Pengeluaran (Expense)</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => handleOpenAddModal("INCOME")}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Catat Pemasukan
            </Button>
            <Button
              onClick={() => handleOpenAddModal("EXPENSE")}
              variant="destructive"
              className="gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Catat Pengeluaran
            </Button>
            {isAdmin && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsResetModalOpen(true)}
                className="gap-2 border-rose-500/30 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 shadow-sm"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Keuangan
              </Button>
            )}
          </div>
        </div>

        {/* Transaction History Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">No. Transaksi</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      Tidak ada transaksi keuangan yang sesuai.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTransactions.map((trx) => {
                    const isIncome = trx.type === "INCOME";
                    return (
                      <TableRow key={trx.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {trx.transactionNumber}
                        </TableCell>
                        <TableCell className="text-sm">{trx.transactionDateFormatted}</TableCell>
                        <TableCell className="font-medium text-foreground">
                          {trx.description || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-[10px]">
                            {trx.category}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isIncome ? (
                            <Badge variant="success" className="gap-1 text-[10px]">
                              <ArrowUpRight className="w-3 h-3" />
                              Pemasukan
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="gap-1 text-[10px]">
                              <ArrowDownRight className="w-3 h-3" />
                              Pengeluaran
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell
                          className={`text-right font-bold ${
                            isIncome ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {isIncome ? "+" : "-"} {formatRupiah(trx.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenDetail(trx)}
                              className="h-8 px-2.5 text-xs gap-1 border-orange-200 text-orange-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                              title="Lihat Detail Transaksi"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenEdit(trx)}
                              className="h-8 px-2.5 text-xs gap-1 border-amber-200 text-amber-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                              title="Edit Transaksi"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenDelete(trx)}
                              className="h-8 px-2.5 text-xs gap-1 border-rose-200 text-rose-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredTransactions.length}
              itemsPerPage={ITEMS_PER_PAGE}
            />
          </CardContent>
        </Card>
      </div>

      {/* Modal Detail Transaksi */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={`Bukti Transaksi ${selectedTransaction?.transactionNumber}`}
        description="Rincian pencatatan mutasi keuangan TOAST,inc"
        maxWidth="md"
      >
        {selectedTransaction && (
          <div className="space-y-4">
            <div
              className={`p-4 rounded-xl border flex items-center justify-between ${
                selectedTransaction.type === "INCOME"
                  ? "bg-emerald-500/10 border-emerald-500/20"
                  : "bg-rose-500/10 border-rose-500/20"
              }`}
            >
              <div>
                <span className="text-xs font-medium text-muted-foreground block">
                  Nominal Transaksi:
                </span>
                <span
                  className={`text-xl font-bold ${
                    selectedTransaction.type === "INCOME" ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {selectedTransaction.type === "INCOME" ? "+" : "-"}{" "}
                  {formatRupiah(selectedTransaction.amount)}
                </span>
              </div>
              <Badge
                variant={selectedTransaction.type === "INCOME" ? "success" : "destructive"}
                className="text-xs px-3 py-1"
              >
                {selectedTransaction.type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
              </Badge>
            </div>

            <div className="space-y-2 text-xs p-3 bg-muted/40 rounded-lg">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tanggal:</span>
                <span className="font-semibold text-foreground">
                  {selectedTransaction.transactionDateFormatted}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kategori:</span>
                <span className="font-semibold text-foreground">
                  {selectedTransaction.category}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Keterangan:</span>
                <span className="font-semibold text-foreground text-right max-w-[200px]">
                  {selectedTransaction.description || "-"}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setIsDetailModalOpen(false)}>Tutup</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Catat Transaksi Baru */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={modalType === "INCOME" ? "Catat Pemasukan Baru" : "Catat Pengeluaran Baru"}
        description="Masukkan rincian transaksi arus kas ke dalam database keuangan"
        maxWidth="md"
      >
        <form onSubmit={handleSaveTransaction} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-trx-id">No. Transaksi *</Label>
              <Input
                id="add-trx-id"
                required
                value={trxNumber}
                onChange={(e) => setTrxNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-trx-date">Tanggal</Label>
              <Input
                id="add-trx-date"
                type="date"
                value={trxDate}
                onChange={(e) => setTrxDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-trx-cat">Kategori</Label>
            <select
              id="add-trx-cat"
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={trxCategory}
              onChange={(e) => setTrxCategory(e.target.value)}
            >
              {modalType === "INCOME" ? (
                <>
                  <option value="PENJUALAN_SANDWICH">PENJUALAN_SANDWICH (Penjualan Harian)</option>
                  <option value="CATERING">CATERING / PESANAN KHUSUS</option>
                  <option value="LAINNYA">PENDAPATAN LAINNYA</option>
                </>
              ) : (
                <>
                  <option value="OPERASIONAL">OPERASIONAL (Gas, Listrik, Air)</option>
                  <option value="GAJI">GAJI KARYAWAN</option>
                  <option value="PERLENGKAPAN">PERLENGKAPAN / PACKAGING</option>
                  <option value="LAINNYA">PENGELUARAN LAINNYA</option>
                </>
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-trx-amount">Nominal (Rp) *</Label>
            <Input
              id="add-trx-amount"
              type="text"
              inputMode="numeric"
              required
              placeholder="Contoh: 250.000"
              value={formatAmountInput(trxAmount)}
              onChange={(e) => handleAmountChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-trx-desc">Keterangan / Deskripsi *</Label>
            <Input
              id="add-trx-desc"
              required
              placeholder="Contoh: Penjualan paket sandwich shift siang..."
              value={trxDesc}
              onChange={(e) => setTrxDesc(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className={
                modalType === "INCOME"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  : "bg-rose-600 hover:bg-rose-700 text-white gap-2"
              }
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <Receipt className="w-4 h-4" />
              Simpan Transaksi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Transaksi */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Data Transaksi"
        description="Perbarui nominal atau keterangan transaksi"
        maxWidth="md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-trx-id">No. Transaksi *</Label>
              <Input
                id="edit-trx-id"
                required
                value={trxNumber}
                onChange={(e) => setTrxNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-trx-date">Tanggal</Label>
              <Input
                id="edit-trx-date"
                type="date"
                value={trxDate}
                onChange={(e) => setTrxDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-trx-cat">Kategori</Label>
            <select
              id="edit-trx-cat"
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={trxCategory}
              onChange={(e) => setTrxCategory(e.target.value)}
            >
              <option value="PENJUALAN_SANDWICH">PENJUALAN_SANDWICH</option>
              <option value="CATERING">CATERING</option>
              <option value="OPERASIONAL">OPERASIONAL</option>
              <option value="GAJI">GAJI</option>
              <option value="PERLENGKAPAN">PERLENGKAPAN</option>
              <option value="LAINNYA">LAINNYA</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-trx-amount">Nominal (Rp) *</Label>
            <Input
              id="edit-trx-amount"
              type="text"
              inputMode="numeric"
              required
              placeholder="Contoh: 250.000"
              value={formatAmountInput(trxAmount)}
              onChange={(e) => handleAmountChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-trx-desc">Keterangan / Deskripsi *</Label>
            <Input
              id="edit-trx-desc"
              required
              value={trxDesc}
              onChange={(e) => setTrxDesc(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Perbarui Transaksi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Konfirmasi Hapus Transaksi"
        description="Apakah Anda yakin ingin menghapus catatan transaksi ini dari kas?"
        maxWidth="sm"
      >
        <div className="py-2">
          <p className="text-sm font-semibold text-foreground font-mono">
            {selectedTransaction?.transactionNumber}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {selectedTransaction?.description} ({formatRupiah(selectedTransaction?.amount || 0)})
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setIsDeleteModalOpen(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Hapus Transaksi
          </Button>
        </div>
      </Modal>
      {/* Modal Konfirmasi Reset Keuangan Manual */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Konfirmasi Reset Keuangan"
        description="Reset ringkasan pemasukan, pengeluaran, dan daftar transaksi periode aktif ke Rp 0 sebelum pergantian bulan."
        maxWidth="sm"
      >
        <div className="py-2 space-y-2">
          <p className="text-sm text-foreground">
            Apakah Anda yakin ingin mereset keuangan periode <strong>{periodLabel}</strong> sekarang?
          </p>
          <p className="text-xs text-muted-foreground">
            Catatan: Tindakan ini tidak menghapus data di database. Seluruh riwayat pemasukan dan pengeluaran tetap tercatat di halaman <strong>Diagram Keuangan</strong> dan <strong>Laporan</strong>.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setIsResetModalOpen(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirmReset}
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            Ya, Reset ke Rp 0
          </Button>
        </div>
      </Modal>
    </>
  );
}
