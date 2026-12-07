"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { transactionSchema } from "@/schemas";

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

export async function getFinancePageDataAction(): Promise<TransactionView[]> {
  const rows = await prisma.transaction.findMany({
    orderBy: { transactionDate: "desc" },
  });

  return rows.map((t) => ({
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

    return { success: true };
  } catch (err) {
    console.error("deleteTransactionAction error:", err);
    return { success: false, error: "Gagal menghapus transaksi" };
  }
}
