"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { usageSchema } from "@/schemas";

export interface UsageItemInput {
  ingredientId: number;
  quantity: number;
}

export interface UsageInput {
  usageNumber: string;
  usageDate: string;
  notes?: string;
  items: UsageItemInput[];
}

export interface UsageDetailView {
  ingredientId: number;
  ingredientName: string;
  quantity: number;
  unitSymbol: string;
}

export interface UsageView {
  id: number;
  usageNumber: string;
  usageDate: string; // YYYY-MM-DD
  usageDateFormatted: string;
  operator: string;
  totalItems: number;
  notes: string;
  items: UsageDetailView[];
}

export interface UsageOptionIngredient {
  id: number;
  name: string;
  unitSymbol: string;
  currentStock: number;
  minStock: number;
}

export async function getUsagesPageDataAction(): Promise<{
  usages: UsageView[];
  ingredients: UsageOptionIngredient[];
}> {
  const [usages, ingredients] = await Promise.all([
    prisma.usage.findMany({
      orderBy: { usageDate: "desc" },
      include: {
        user: { select: { name: true } },
        details: {
          include: {
            ingredient: {
              include: { unit: true },
            },
          },
        },
      },
    }),
    prisma.ingredient.findMany({
      orderBy: { name: "asc" },
      include: { unit: true },
    }),
  ]);

  return {
    usages: usages.map((u) => ({
      id: u.id,
      usageNumber: u.usageNumber,
      usageDate: new Date(u.usageDate).toISOString().slice(0, 10),
      usageDateFormatted: new Date(u.usageDate).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      operator: u.user?.name || "Admin TOAST,inc",
      totalItems: u.details.length,
      notes: u.notes || "",
      items: u.details.map((d) => ({
        ingredientId: d.ingredientId,
        ingredientName: d.ingredient.name,
        quantity: d.quantity,
        unitSymbol: d.ingredient.unit.symbol,
      })),
    })),
    ingredients: ingredients.map((ing) => ({
      id: ing.id,
      name: ing.name,
      unitSymbol: ing.unit.symbol,
      currentStock: ing.currentStock,
      minStock: ing.minStock,
    })),
  };
}

export async function createUsageAction(input: UsageInput): Promise<{
  success: boolean;
  data?: UsageView;
  lowStockWarnings?: string[];
  error?: string;
}> {
  const normalizedItems = input.items.map((i) => ({
    ingredientId: Number(i.ingredientId),
    quantity: Number(i.quantity),
  }));

  const parsed = usageSchema.safeParse({
    usageNumber: input.usageNumber.trim(),
    usageDate: new Date(input.usageDate),
    items: normalizedItems,
    notes: input.notes,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data pemakaian tidak valid",
    };
  }

  const session = await getSession();

  try {
    const existingCode = await prisma.usage.findUnique({
      where: { usageNumber: parsed.data.usageNumber },
    });
    if (existingCode) {
      return {
        success: false,
        error: `Kode pemakaian "${parsed.data.usageNumber}" sudah digunakan.`,
      };
    }

    const lowStockWarnings: string[] = [];

    const result = await prisma.$transaction(async (tx) => {
      // Aggregate quantities by ingredientId to validate total demand accurately
      const qtyByIngredient = new Map<number, number>();
      for (const item of normalizedItems) {
        qtyByIngredient.set(
          item.ingredientId,
          (qtyByIngredient.get(item.ingredientId) || 0) + item.quantity
        );
      }

      // Validate stock availability (prevent negative stock)
      for (const [ingId, totalReq] of Array.from(qtyByIngredient.entries())) {
        const ing = await tx.ingredient.findUnique({
          where: { id: ingId },
          include: { unit: true },
        });
        if (!ing) {
          throw new Error("Bahan baku tidak ditemukan");
        }
        if (ing.currentStock < totalReq) {
          throw new Error(
            `Stok "${ing.name}" tidak mencukupi (tersedia: ${ing.currentStock} ${ing.unit.symbol}, diminta: ${totalReq} ${ing.unit.symbol})`
          );
        }
      }

      // Create usage record
      const usage = await tx.usage.create({
        data: {
          usageNumber: parsed.data.usageNumber,
          usageDate: parsed.data.usageDate,
          userId: session?.id || null,
          notes: parsed.data.notes?.trim() || null,
          details: {
            create: normalizedItems.map((i) => ({
              ingredientId: i.ingredientId,
              quantity: i.quantity,
            })),
          },
        },
        include: {
          user: { select: { name: true } },
          details: {
            include: {
              ingredient: { include: { unit: true } },
            },
          },
        },
      });

      // Automatically decrement stock and check minimum threshold
      for (const [ingId, totalReq] of Array.from(qtyByIngredient.entries())) {
        const updatedIng = await tx.ingredient.update({
          where: { id: ingId },
          data: {
            currentStock: { decrement: totalReq },
          },
          include: { unit: true },
        });

        if (updatedIng.currentStock <= updatedIng.minStock) {
          lowStockWarnings.push(
            `${updatedIng.name} (sisa ${updatedIng.currentStock} ${updatedIng.unit.symbol}, min ${updatedIng.minStock})`
          );
        }
      }

      return usage;
    });

    revalidatePath("/usages");
    revalidatePath("/ingredients");
    revalidatePath("/dashboard");

    return {
      success: true,
      lowStockWarnings,
      data: {
        id: result.id,
        usageNumber: result.usageNumber,
        usageDate: new Date(result.usageDate).toISOString().slice(0, 10),
        usageDateFormatted: new Date(result.usageDate).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        operator: result.user?.name || "Admin TOAST,inc",
        totalItems: result.details.length,
        notes: result.notes || "",
        items: result.details.map((d) => ({
          ingredientId: d.ingredientId,
          ingredientName: d.ingredient.name,
          quantity: d.quantity,
          unitSymbol: d.ingredient.unit.symbol,
        })),
      },
    };
  } catch (err: unknown) {
    console.error("createUsageAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal mencatat pemakaian bahan",
    };
  }
}

export async function updateUsageAction(
  id: number,
  input: UsageInput
): Promise<{
  success: boolean;
  data?: UsageView;
  lowStockWarnings?: string[];
  error?: string;
}> {
  const normalizedItems = input.items.map((i) => ({
    ingredientId: Number(i.ingredientId),
    quantity: Number(i.quantity),
  }));

  const parsed = usageSchema.safeParse({
    usageNumber: input.usageNumber.trim(),
    usageDate: new Date(input.usageDate),
    items: normalizedItems,
    notes: input.notes,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data pemakaian tidak valid",
    };
  }

  try {
    const lowStockWarnings: string[] = [];

    const result = await prisma.$transaction(async (tx) => {
      const oldUsage = await tx.usage.findUnique({
        where: { id },
        include: { details: true },
      });
      if (!oldUsage) {
        throw new Error("Data pemakaian tidak ditemukan");
      }

      // 1. Restore old quantities
      for (const oldItem of oldUsage.details) {
        await tx.ingredient.update({
          where: { id: oldItem.ingredientId },
          data: { currentStock: { increment: oldItem.quantity } },
        });
      }

      // 2. Validate new quantities against restored stock
      const qtyByIngredient = new Map<number, number>();
      for (const item of normalizedItems) {
        qtyByIngredient.set(
          item.ingredientId,
          (qtyByIngredient.get(item.ingredientId) || 0) + item.quantity
        );
      }

      for (const [ingId, totalReq] of Array.from(qtyByIngredient.entries())) {
        const ing = await tx.ingredient.findUnique({
          where: { id: ingId },
          include: { unit: true },
        });
        if (!ing) {
          throw new Error("Bahan baku tidak ditemukan");
        }
        if (ing.currentStock < totalReq) {
          throw new Error(
            `Stok "${ing.name}" tidak mencukupi (tersedia: ${ing.currentStock} ${ing.unit.symbol}, diminta: ${totalReq} ${ing.unit.symbol})`
          );
        }
      }

      // 3. Replace usage details
      await tx.usageDetail.deleteMany({ where: { usageId: id } });

      const updated = await tx.usage.update({
        where: { id },
        data: {
          usageNumber: parsed.data.usageNumber,
          usageDate: parsed.data.usageDate,
          notes: parsed.data.notes?.trim() || null,
          details: {
            create: normalizedItems.map((i) => ({
              ingredientId: i.ingredientId,
              quantity: i.quantity,
            })),
          },
        },
        include: {
          user: { select: { name: true } },
          details: {
            include: {
              ingredient: { include: { unit: true } },
            },
          },
        },
      });

      // 4. Decrement new quantities
      for (const [ingId, totalReq] of Array.from(qtyByIngredient.entries())) {
        const updatedIng = await tx.ingredient.update({
          where: { id: ingId },
          data: { currentStock: { decrement: totalReq } },
          include: { unit: true },
        });
        if (updatedIng.currentStock <= updatedIng.minStock) {
          lowStockWarnings.push(
            `${updatedIng.name} (sisa ${updatedIng.currentStock} ${updatedIng.unit.symbol})`
          );
        }
      }

      return updated;
    });

    revalidatePath("/usages");
    revalidatePath("/ingredients");
    revalidatePath("/dashboard");

    return {
      success: true,
      lowStockWarnings,
      data: {
        id: result.id,
        usageNumber: result.usageNumber,
        usageDate: new Date(result.usageDate).toISOString().slice(0, 10),
        usageDateFormatted: new Date(result.usageDate).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        operator: result.user?.name || "Admin TOAST,inc",
        totalItems: result.details.length,
        notes: result.notes || "",
        items: result.details.map((d) => ({
          ingredientId: d.ingredientId,
          ingredientName: d.ingredient.name,
          quantity: d.quantity,
          unitSymbol: d.ingredient.unit.symbol,
        })),
      },
    };
  } catch (err: unknown) {
    console.error("updateUsageAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui pemakaian bahan",
    };
  }
}

export async function deleteUsageAction(id: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.usage.findUnique({
        where: { id },
        include: { details: true },
      });
      if (!existing) {
        throw new Error("Data pemakaian tidak ditemukan");
      }

      // Restore stock
      for (const item of existing.details) {
        await tx.ingredient.update({
          where: { id: item.ingredientId },
          data: { currentStock: { increment: item.quantity } },
        });
      }

      await tx.usage.delete({ where: { id } });
    });

    revalidatePath("/usages");
    revalidatePath("/ingredients");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err: unknown) {
    console.error("deleteUsageAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Gagal menghapus pemakaian",
    };
  }
}
