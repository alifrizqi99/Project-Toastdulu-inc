"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { transactionSchema } from "@/schemas";
import {
  FINANCE_RESET_SETTING_KEY,
  formatResetTimestamp,
  getActiveFinancePeriodFilter,
} from "@/lib/finance-period";

export interface TransactionInput {
  transactionNumber: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  transactionDate: string;
  description?: string;
}

export interface TransactionView {
  id: number;
  transactionNumber: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  transactionDateFormatted: string;
  description: string;
  purchaseId: number | null;
}

export interface FinancePageData {
  transactions: TransactionView[];
  periodLabel: string;
  periodKey: string; // YYYY-MM
  lastResetLabel: string | null;
}

export interface FinanceChartTransaction {
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
}

function mapTransactionToView(t: {
  id: number;
  transactionNumber: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  transactionDate: Date;
  description: string | null;
  purchaseId: number | null;
}): TransactionView {
  return {
    id: t.id,
    transactionNumber: t.transactionNumber,
    type: t.type,
    category: t.category,
    amount: t.amount,
    transactionDate: new Date(t.transactionDate).toISOString().slice(0, 10),
    transactionDateFormatted: new Date(t.transactionDate).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    description: t.description || "",
    purchaseId: t.purchaseId,
  };
}

/**
 * Mengambil data transaksi keuangan untuk bulan berjalan (otomatis tereset setiap awal bulan,
 * atau sejak reset manual terakhir jika dilakukan di bulan berjalan).
 */
export async function getFinancePageDataAction(): Promise<FinancePageData> {
  const { where, periodLabel, periodKey, lastResetLabel } =
    await getActiveFinancePeriodFilter();

  const rows = await prisma.transaction.findMany({
    where,
    orderBy: { transactionDate: "desc" },
  });

  return {
    transactions: rows.map(mapTransactionToView),
    periodLabel,
    periodKey,
    lastResetLabel,
  };
}

/**
 * Mereset tampilan & kalkulasi halaman Keuangan bulan berjalan ke Rp 0 secara manual (khusus Admin)
 * tanpa menghapus riwayat transaksi pada Diagram Keuangan.
 */
export async function resetFinanceAction(): Promise<{
  success: boolean;
  lastResetLabel?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return {
      success: false,
      error: "Hanya Admin yang memiliki izin untuk mereset data keuangan.",
    };
  }

  try {
    const now = new Date();
    await prisma.setting.upsert({
      where: { key: FINANCE_RESET_SETTING_KEY },
      update: { value: now.toISOString() },
      create: { key: FINANCE_RESET_SETTING_KEY, value: now.toISOString() },
    });

    revalidatePath("/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      lastResetLabel: formatResetTimestamp(now),
    };
  } catch (err) {
    console.error("resetFinanceAction error:", err);
    return {
      success: false,
      error: "Gagal mereset data keuangan.",
    };
  }
}

/**
 * Mengambil seluruh riwayat transaksi tanpa reset bulanan untuk halaman Diagram Keuangan.
 */
export async function getFinanceChartDataAction(): Promise<FinanceChartTransaction[]> {
  const rows = await prisma.transaction.findMany({
    orderBy: { transactionDate: "asc" },
    select: {
      type: true,
      category: true,
      amount: true,
      transactionDate: true,
    },
  });

  return rows.map((t) => ({
    type: t.type,
    category: t.category,
    amount: t.amount,
    transactionDate: new Date(t.transactionDate).toISOString().slice(0, 10),
  }));
}

export async function createTransactionAction(input: TransactionInput): Promise<{
  success: boolean;
  data?: TransactionView;
  error?: string;
}> {
  const parsed = transactionSchema.safeParse({
    transactionNumber: input.transactionNumber.trim(),
    type: input.type,
    category: input.category,
    amount: Number(input.amount),
    transactionDate: new Date(input.transactionDate),
    description: input.description,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data transaksi tidak valid",
    };
  }

  const session = await getSession();

  try {
    const existing = await prisma.transaction.findUnique({
      where: { transactionNumber: parsed.data.transactionNumber },
    });
    if (existing) {
      return {
        success: false,
        error: `Nomor transaksi "${parsed.data.transactionNumber}" sudah terdaftar.`,
      };
    }

    const created = await prisma.transaction.create({
      data: {
        transactionNumber: parsed.data.transactionNumber,
        type: parsed.data.type,
        category: parsed.data.category,
        amount: parsed.data.amount,
        transactionDate: parsed.data.transactionDate,
        description: parsed.data.description?.trim() || null,
        userId: session?.id || null,
      },
    });

    revalidatePath("/finance");
    revalidatePath("/dashboard");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: {
        id: created.id,
        transactionNumber: created.transactionNumber,
        type: created.type,
        category: created.category,
        amount: created.amount,
        transactionDate: new Date(created.transactionDate).toISOString().slice(0, 10),
        transactionDateFormatted: new Date(created.transactionDate).toLocaleDateString(
          "id-ID",
          { day: "2-digit", month: "short", year: "numeric" }
        ),
        description: created.description || "",
        purchaseId: created.purchaseId,
      },
    };
  } catch (err) {
    console.error("createTransactionAction error:", err);
    return { success: false, error: "Gagal menyimpan transaksi ke database" };
  }
}

export async function updateTransactionAction(
  id: number,
  input: TransactionInput
): Promise<{
  success: boolean;
  data?: TransactionView;
  error?: string;
}> {
  const parsed = transactionSchema.safeParse({
    transactionNumber: input.transactionNumber.trim(),
    type: input.type,
    category: input.category,
    amount: Number(input.amount),
    transactionDate: new Date(input.transactionDate),
    description: input.description,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data transaksi tidak valid",
    };
  }

  try {
    const existing = await prisma.transaction.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Transaksi tidak ditemukan" };
    }
    if (existing.purchaseId) {
      return {
        success: false,
        error:
          "Transaksi ini terhubung otomatis dengan faktur Pembelian. Ubah data melalui menu Pembelian.",
      };
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: {
        transactionNumber: parsed.data.transactionNumber,
        type: parsed.data.type,
        category: parsed.data.category,
        amount: parsed.data.amount,
        transactionDate: parsed.data.transactionDate,
        description: parsed.data.description?.trim() || null,
      },
    });

    revalidatePath("/finance");
    revalidatePath("/dashboard");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: {
        id: updated.id,
        transactionNumber: updated.transactionNumber,
        type: updated.type,
        category: updated.category,
        amount: updated.amount,
        transactionDate: new Date(updated.transactionDate).toISOString().slice(0, 10),
        transactionDateFormatted: new Date(updated.transactionDate).toLocaleDateString(
          "id-ID",
          { day: "2-digit", month: "short", year: "numeric" }
        ),
        description: updated.description || "",
        purchaseId: updated.purchaseId,
      },
    };
  } catch (err) {
    console.error("updateTransactionAction error:", err);
    return { success: false, error: "Gagal memperbarui transaksi" };
  }
}

export async function deleteTransactionAction(id: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const existing = await prisma.transaction.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Transaksi tidak ditemukan" };
    }
    if (existing.purchaseId) {
      return {
        success: false,
        error:
          "Transaksi ini terhubung otomatis dengan faktur Pembelian. Hapus melalui menu Pembelian agar stok tetap sinkron.",
      };
    }

    await prisma.transaction.delete({ where: { id } });

    revalidatePath("/finance");
    revalidatePath("/dashboard");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err) {
    console.error("deleteTransactionAction error:", err);
    return { success: false, error: "Gagal menghapus transaksi" };
  }
}
