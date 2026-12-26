"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { purchaseSchema } from "@/schemas";

export interface PurchaseItemInput {
  ingredientId: number;
  quantity: number;
  unitPrice: number;
}

export interface PurchaseInput {
  invoiceNumber: string;
  purchaseDate: string;
  supplierId: number;
  notes?: string;
  items: PurchaseItemInput[];
}

export interface PurchaseDetailView {
  ingredientId: number;
  ingredientName: string;
  quantity: number;
  unitSymbol: string;
  unitPrice: number;
  subtotal: number;
}

export interface PurchaseView {
  id: number;
  invoiceNumber: string;
  purchaseDate: string; // ISO YYYY-MM-DD
  purchaseDateFormatted: string;
  supplierId: number;
  supplierName: string;
  totalItems: number;
  totalAmount: number;
  notes: string;
  hasFinanceTransaction: boolean;
  items: PurchaseDetailView[];
}

export interface PurchaseFormOptionSupplier {
  id: number;
  name: string;
}

export interface PurchaseFormOptionIngredient {
  id: number;
  name: string;
  unitSymbol: string;
  pricePerUnit: number;
  currentStock: number;
}

export async function getPurchasesPageDataAction(): Promise<{
  purchases: PurchaseView[];
  suppliers: PurchaseFormOptionSupplier[];
  ingredients: PurchaseFormOptionIngredient[];
}> {
  const [purchases, suppliers, ingredients] = await Promise.all([
    prisma.purchase.findMany({
      orderBy: { purchaseDate: "desc" },
      include: {
        supplier: true,
        transaction: true,
        details: {
          include: {
            ingredient: {
              include: { unit: true },
            },
          },
        },
      },
    }),
    prisma.supplier.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.ingredient.findMany({
      orderBy: { name: "asc" },
      include: { unit: true },
    }),
  ]);

  return {
    purchases: purchases.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber,
      purchaseDate: new Date(p.purchaseDate).toISOString().slice(0, 10),
      purchaseDateFormatted: new Date(p.purchaseDate).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      totalItems: p.details.length,
      totalAmount: p.totalAmount,
      notes: p.notes || "",
      hasFinanceTransaction: Boolean(p.transaction),
      items: p.details.map((d) => ({
        ingredientId: d.ingredientId,
        ingredientName: d.ingredient.name,
        quantity: d.quantity,
        unitSymbol: d.ingredient.unit.symbol,
        unitPrice: d.unitPrice,
        subtotal: d.subtotal,
      })),
    })),
    suppliers,
    ingredients: ingredients.map((ing) => ({
      id: ing.id,
      name: ing.name,
      unitSymbol: ing.unit.symbol,
      pricePerUnit: ing.pricePerUnit,
      currentStock: ing.currentStock,
    })),
  };
}

export async function createPurchaseAction(input: PurchaseInput): Promise<{
  success: boolean;
  data?: PurchaseView;
  error?: string;
}> {
  const itemsWithSubtotal = input.items.map((item) => ({
    ingredientId: Number(item.ingredientId),
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    subtotal: Number(item.quantity) * Number(item.unitPrice),
  }));

  const parsed = purchaseSchema.safeParse({
    invoiceNumber: input.invoiceNumber.trim(),
    purchaseDate: new Date(input.purchaseDate),
    supplierId: Number(input.supplierId),
    items: itemsWithSubtotal,
    notes: input.notes,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data pembelian tidak valid",
    };
  }

  const session = await getSession();
  const totalAmount = itemsWithSubtotal.reduce((sum, i) => sum + i.subtotal, 0);

  try {
    const existingInvoice = await prisma.purchase.findUnique({
      where: { invoiceNumber: parsed.data.invoiceNumber },
    });
    if (existingInvoice) {
      return {
        success: false,
        error: `Nomor invoice "${parsed.data.invoiceNumber}" sudah digunakan.`,
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({
        where: { id: parsed.data.supplierId },
      });
      if (!supplier) {
        throw new Error("Supplier tidak ditemukan");
      }

      const purchase = await tx.purchase.create({
        data: {
          invoiceNumber: parsed.data.invoiceNumber,
          purchaseDate: parsed.data.purchaseDate,
          supplierId: parsed.data.supplierId,
          userId: session?.id || null,
          totalAmount,
          notes: parsed.data.notes?.trim() || null,
          details: {
            create: itemsWithSubtotal.map((item) => ({
              ingredientId: item.ingredientId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal,
            })),
          },
        },
        include: {
          supplier: true,
          details: {
            include: {
              ingredient: { include: { unit: true } },
            },
          },
        },
      });

      // Automatically increment ingredient stock & update latest unit price
      for (const item of itemsWithSubtotal) {
        await tx.ingredient.update({
          where: { id: item.ingredientId },
          data: {
            currentStock: { increment: item.quantity },
            ...(item.unitPrice > 0 ? { pricePerUnit: item.unitPrice } : {}),
          },
        });
      }

      // Automatically record expense transaction (purchaseId is @unique, preventing duplicates)
      const trxNumber = `TRX-${parsed.data.invoiceNumber}-${Date.now().toString().slice(-4)}`;
      await tx.transaction.create({
        data: {
          transactionNumber: trxNumber,
          type: "EXPENSE",
          category: "PEMBELIAN_BAHAN",
          amount: totalAmount,
          transactionDate: parsed.data.purchaseDate,
          description: `Pembelian Bahan (${supplier.name}) - ${parsed.data.invoiceNumber}`,
          purchaseId: purchase.id,
          userId: session?.id || null,
        },
      });

      return purchase;
    });

    revalidatePath("/purchases");
    revalidatePath("/ingredients");
    revalidatePath("/finance");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");
    revalidatePath("/suppliers");

    return {
      success: true,
      data: {
        id: result.id,
        invoiceNumber: result.invoiceNumber,
        purchaseDate: new Date(result.purchaseDate).toISOString().slice(0, 10),
        purchaseDateFormatted: new Date(result.purchaseDate).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        supplierId: result.supplierId,
        supplierName: result.supplier.name,
        totalItems: result.details.length,
        totalAmount: result.totalAmount,
        notes: result.notes || "",
        hasFinanceTransaction: true,
        items: result.details.map((d) => ({
          ingredientId: d.ingredientId,
          ingredientName: d.ingredient.name,
          quantity: d.quantity,
          unitSymbol: d.ingredient.unit.symbol,
          unitPrice: d.unitPrice,
          subtotal: d.subtotal,
        })),
      },
    };
  } catch (err: unknown) {
    console.error("createPurchaseAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan transaksi pembelian",
    };
  }
}

export async function updatePurchaseAction(
  id: number,
  input: PurchaseInput
): Promise<{
  success: boolean;
  data?: PurchaseView;
  error?: string;
}> {
  const itemsWithSubtotal = input.items.map((item) => ({
    ingredientId: Number(item.ingredientId),
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    subtotal: Number(item.quantity) * Number(item.unitPrice),
  }));

  const parsed = purchaseSchema.safeParse({
    invoiceNumber: input.invoiceNumber.trim(),
    purchaseDate: new Date(input.purchaseDate),
    supplierId: Number(input.supplierId),
    items: itemsWithSubtotal,
    notes: input.notes,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data pembelian tidak valid",
    };
  }

  const session = await getSession();
  const totalAmount = itemsWithSubtotal.reduce((sum, i) => sum + i.subtotal, 0);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const oldPurchase = await tx.purchase.findUnique({
        where: { id },
        include: { details: true, transaction: true },
      });
      if (!oldPurchase) {
        throw new Error("Data pembelian tidak ditemukan");
      }

      // 1. Revert old stock quantities
      for (const oldItem of oldPurchase.details) {
        const ing = await tx.ingredient.findUnique({ where: { id: oldItem.ingredientId } });
        if (ing) {
          const nextStock = Math.max(0, ing.currentStock - oldItem.quantity);
          await tx.ingredient.update({
            where: { id: oldItem.ingredientId },
            data: { currentStock: nextStock },
          });
        }
      }

      // 2. Delete old details
      await tx.purchaseDetail.deleteMany({ where: { purchaseId: id } });

      // 3. Update purchase + create new details
      const updated = await tx.purchase.update({
        where: { id },
        data: {
          invoiceNumber: parsed.data.invoiceNumber,
          purchaseDate: parsed.data.purchaseDate,
          supplierId: parsed.data.supplierId,
          totalAmount,
          notes: parsed.data.notes?.trim() || null,
          details: {
            create: itemsWithSubtotal.map((item) => ({
              ingredientId: item.ingredientId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal,
            })),
          },
        },
        include: {
          supplier: true,
          details: {
            include: {
              ingredient: { include: { unit: true } },
            },
          },
        },
      });

      // 4. Apply new stock quantities
      for (const newItem of itemsWithSubtotal) {
        await tx.ingredient.update({
          where: { id: newItem.ingredientId },
          data: {
            currentStock: { increment: newItem.quantity },
            ...(newItem.unitPrice > 0 ? { pricePerUnit: newItem.unitPrice } : {}),
          },
        });
      }

      // 5. Sync linked expense transaction without creating duplicates
      if (oldPurchase.transaction) {
        await tx.transaction.update({
          where: { id: oldPurchase.transaction.id },
          data: {
            amount: totalAmount,
            transactionDate: parsed.data.purchaseDate,
            description: `Pembelian Bahan (${updated.supplier.name}) - ${updated.invoiceNumber}`,
          },
        });
      } else {
        await tx.transaction.create({
          data: {
            transactionNumber: `TRX-${updated.invoiceNumber}-${Date.now().toString().slice(-4)}`,
            type: "EXPENSE",
            category: "PEMBELIAN_BAHAN",
            amount: totalAmount,
            transactionDate: parsed.data.purchaseDate,
            description: `Pembelian Bahan (${updated.supplier.name}) - ${updated.invoiceNumber}`,
            purchaseId: updated.id,
            userId: session?.id || null,
          },
        });
      }

      return updated;
    });

    revalidatePath("/purchases");
    revalidatePath("/ingredients");
    revalidatePath("/finance");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");
    revalidatePath("/suppliers");

    return {
      success: true,
      data: {
        id: result.id,
        invoiceNumber: result.invoiceNumber,
        purchaseDate: new Date(result.purchaseDate).toISOString().slice(0, 10),
        purchaseDateFormatted: new Date(result.purchaseDate).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        supplierId: result.supplierId,
        supplierName: result.supplier.name,
        totalItems: result.details.length,
        totalAmount: result.totalAmount,
        notes: result.notes || "",
        hasFinanceTransaction: true,
        items: result.details.map((d) => ({
          ingredientId: d.ingredientId,
          ingredientName: d.ingredient.name,
          quantity: d.quantity,
          unitSymbol: d.ingredient.unit.symbol,
          unitPrice: d.unitPrice,
          subtotal: d.subtotal,
        })),
      },
    };
  } catch (err: unknown) {
    console.error("updatePurchaseAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui pembelian",
    };
  }
}

export async function deletePurchaseAction(id: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.purchase.findUnique({
        where: { id },
        include: { details: true },
      });
      if (!existing) {
        throw new Error("Data pembelian tidak ditemukan");
      }

      // Revert stock
      for (const item of existing.details) {
        const ing = await tx.ingredient.findUnique({ where: { id: item.ingredientId } });
        if (ing) {
          const nextStock = Math.max(0, ing.currentStock - item.quantity);
          await tx.ingredient.update({
            where: { id: item.ingredientId },
            data: { currentStock: nextStock },
          });
        }
      }

      // Delete linked finance transaction
      await tx.transaction.deleteMany({ where: { purchaseId: id } });

      // Delete purchase (cascades to purchase_details)
      await tx.purchase.delete({ where: { id } });
    });

    revalidatePath("/purchases");
    revalidatePath("/ingredients");
    revalidatePath("/finance");
    revalidatePath("/finance-chart");
    revalidatePath("/dashboard");
    revalidatePath("/suppliers");

    return { success: true };
  } catch (err: unknown) {
    console.error("deletePurchaseAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal menghapus transaksi pembelian",
    };
  }
}
