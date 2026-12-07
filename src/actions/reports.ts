"use server";

import { prisma } from "@/lib/prisma";
import { ReportDataset, ReportType } from "@/lib/export-utils";

export interface ReportFilter {
  startDate?: string;
  endDate?: string;
  categoryId?: number;
  supplierId?: number;
}

export async function getReportFilterOptionsAction() {
  const [categories, suppliers] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return { categories, suppliers };
}

export async function generateReportDatasetAction(
  type: ReportType,
  filter: ReportFilter = {}
): Promise<{ success: boolean; data?: ReportDataset; error?: string }> {
  try {
    const dateRange: { gte?: Date; lte?: Date } = {};
    if (filter.startDate) {
      dateRange.gte = new Date(`${filter.startDate}T00:00:00.000Z`);
    }
    if (filter.endDate) {
      dateRange.lte = new Date(`${filter.endDate}T23:59:59.999Z`);
    }
    const hasDateFilter = Boolean(filter.startDate || filter.endDate);

    if (type === "inventory") {
      const ingredients = await prisma.ingredient.findMany({
        where: filter.categoryId ? { categoryId: filter.categoryId } : undefined,
        include: { category: true, unit: true },
        orderBy: { name: "asc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Persediaan & Nilai Stok Bahan Baku",
          columns: [
            "No",
            "Nama Bahan",
            "Kategori",
            "Satuan",
            "Stok Tersedia",
            "Batas Min.",
            "Harga Satuan",
            "Total Valuasi",
            "Status",
          ],
          rows: ingredients.map((ing, idx) => [
            idx + 1,
            ing.name,
            ing.category.name,
            ing.unit.name,
            ing.currentStock,
            ing.minStock,
            ing.pricePerUnit,
            Math.round(ing.currentStock * ing.pricePerUnit),
            ing.currentStock <= ing.minStock ? "Stok Menipis" : "Aman",
          ]),
        },
      };
    }

    if (type === "purchases") {
      const purchases = await prisma.purchase.findMany({
        where: {
          ...(hasDateFilter ? { purchaseDate: dateRange } : {}),
          ...(filter.supplierId ? { supplierId: filter.supplierId } : {}),
        },
        include: { supplier: true, details: true },
        orderBy: { purchaseDate: "desc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Riwayat Pengadaan & Pembelian Bahan",
          columns: [
            "No",
            "No. Invoice",
            "Tanggal",
            "Supplier",
            "Jumlah Item",
            "Total Biaya",
            "Catatan",
          ],
          rows: purchases.map((p, idx) => [
            idx + 1,
            p.invoiceNumber,
            new Date(p.purchaseDate).toLocaleDateString("id-ID"),
            p.supplier.name,
            `${p.details.length} Bahan`,
            p.totalAmount,
            p.notes || "-",
          ]),
        },
      };
    }

    if (type === "usages") {
      const usages = await prisma.usage.findMany({
        where: hasDateFilter ? { usageDate: dateRange } : undefined,
        include: {
          user: { select: { name: true } },
          details: { include: { ingredient: { include: { unit: true } } } },
        },
        orderBy: { usageDate: "desc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Pemakaian Bahan Baku Produksi",
          columns: [
            "No",
            "Kode Pemakaian",
            "Tanggal",
            "Rincian Bahan Dipakai",
            "Operator",
            "Catatan",
          ],
          rows: usages.map((u, idx) => [
            idx + 1,
            u.usageNumber,
            new Date(u.usageDate).toLocaleDateString("id-ID"),
            u.details
              .map((d) => `${d.ingredient.name} (${d.quantity} ${d.ingredient.unit.symbol})`)
              .join(", "),
            u.user?.name || "Admin TOAST,inc",
            u.notes || "-",
          ]),
        },
      };
    }

    if (type === "suppliers") {
      const suppliers = await prisma.supplier.findMany({
        where: filter.supplierId ? { id: filter.supplierId } : undefined,
        include: { _count: { select: { purchases: true } } },
        orderBy: { rating: "desc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Data Mitra Supplier & Keandalan",
          columns: [
            "No",
            "Nama Supplier",
            "Telepon",
            "Email",
            "Rating",
            "Jumlah Transaksi PO",
          ],
          rows: suppliers.map((s, idx) => [
            idx + 1,
            s.name,
            s.phone || "-",
            s.email || "-",
            `${s.rating.toFixed(1)} / 5.0`,
            `${s._count.purchases} PO`,
          ]),
        },
      };
    }

    if (type === "income") {
      const incomes = await prisma.transaction.findMany({
        where: {
          type: "INCOME",
          ...(hasDateFilter ? { transactionDate: dateRange } : {}),
        },
        orderBy: { transactionDate: "desc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Arus Kas Pemasukan & Penjualan",
          columns: [
            "No",
            "No. Transaksi",
            "Tanggal",
            "Kategori",
            "Deskripsi",
            "Nominal",
          ],
          rows: incomes.map((t, idx) => [
            idx + 1,
            t.transactionNumber,
            new Date(t.transactionDate).toLocaleDateString("id-ID"),
            t.category,
            t.description || "-",
            t.amount,
          ]),
        },
      };
    }

    if (type === "expense") {
      const expenses = await prisma.transaction.findMany({
        where: {
          type: "EXPENSE",
          ...(hasDateFilter ? { transactionDate: dateRange } : {}),
        },
        orderBy: { transactionDate: "desc" },
      });

      return {
        success: true,
        data: {
          title: "Laporan Rekapitulasi Pengeluaran Operasional",
          columns: [
            "No",
            "No. Transaksi",
            "Tanggal",
            "Kategori",
            "Keterangan Beban",
            "Nominal",
          ],
          rows: expenses.map((t, idx) => [
            idx + 1,
            t.transactionNumber,
            new Date(t.transactionDate).toLocaleDateString("id-ID"),
            t.category,
            t.description || "-",
            t.amount,
          ]),
        },
      };
    }

    // profit-loss
    const transactions = await prisma.transaction.findMany({
      where: hasDateFilter ? { transactionDate: dateRange } : undefined,
    });

    let totalIncome = 0;
    let totalPurchaseExpense = 0;
    let totalOtherExpense = 0;

    for (const trx of transactions) {
      if (trx.type === "INCOME") {
        totalIncome += trx.amount;
      } else if (trx.category === "PEMBELIAN_BAHAN") {
        totalPurchaseExpense += trx.amount;
      } else {
        totalOtherExpense += trx.amount;
      }
    }

    const totalExpense = totalPurchaseExpense + totalOtherExpense;
    const netProfit = totalIncome - totalExpense;
    const margin =
      totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0.0";

    return {
      success: true,
      data: {
        title: "Laporan Perhitungan Laba & Rugi Usaha",
        columns: ["Komponen Keuangan", "Keterangan", "Total Nominal"],
        rows: [
          ["Total Pemasukan (Gross Sales)", "Akumulasi penjualan sandwich & pesanan", totalIncome],
          ["Biaya Pembelian Bahan Baku", "Pengeluaran pengadaan bahan baku supplier", totalPurchaseExpense],
          ["Biaya Operasional & Lainnya", "Beban utilitas, gas, kemasan & operasional", totalOtherExpense],
          ["Total Pengeluaran", "Akumulasi seluruh pengeluaran kas", totalExpense],
          [
            "Estimasi Laba Bersih (Net Profit)",
            `Selisih Pemasukan - Pengeluaran (Margin: ${margin}%)`,
            netProfit,
          ],
        ],
      },
    };
  } catch (err) {
    console.error("generateReportDatasetAction error:", err);
    return { success: false, error: "Gagal mengambil data laporan dari database" };
  }
}
