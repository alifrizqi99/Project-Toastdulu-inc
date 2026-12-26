"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ingredientSchema, categorySchema, unitSchema } from "@/schemas";
import { z } from "zod";

export type IngredientFormInput = z.infer<typeof ingredientSchema>;

export interface CategoryView {
  id: number;
  name: string;
  description: string;
}

export interface UnitView {
  id: number;
  name: string;
  symbol: string;
}

export interface IngredientView {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  unitId: number;
  unitName: string;
  unitSymbol: string;
  currentStock: number;
  minStock: number;
  pricePerUnit: number;
}

export async function getIngredientsPageDataAction(): Promise<{
  ingredients: IngredientView[];
  categories: CategoryView[];
  units: UnitView[];
}> {
  const [ingredients, categories, units] = await Promise.all([
    prisma.ingredient.findMany({
      include: { category: true, unit: true },
      orderBy: { name: "asc" },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.unit.findMany({ orderBy: { name: "asc" } }),
  ]);

  return {
    ingredients: ingredients.map((ing) => ({
      id: ing.id,
      name: ing.name,
      categoryId: ing.categoryId,
      categoryName: ing.category.name,
      unitId: ing.unitId,
      unitName: ing.unit.name,
      unitSymbol: ing.unit.symbol,
      currentStock: ing.currentStock,
      minStock: ing.minStock,
      pricePerUnit: ing.pricePerUnit,
    })),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || "",
    })),
    units: units.map((u) => ({
      id: u.id,
      name: u.name,
      symbol: u.symbol,
    })),
  };
}

async function resolveCategoryId(categoryName: string): Promise<number> {
  const trimmed = categoryName.trim();
  const categories = await prisma.category.findMany();
  const existing = categories.find(
    (c) => c.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) {
    return existing.id;
  }
  const created = await prisma.category.create({
    data: { name: trimmed },
  });
  return created.id;
}

export async function createIngredientAction(data: IngredientFormInput): Promise<{
  success: boolean;
  data?: IngredientView;
  error?: string;
}> {
  const parsed = ingredientSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data bahan baku tidak valid",
    };
  }

  try {
    const categoryId = await resolveCategoryId(parsed.data.categoryName);
    const created = await prisma.ingredient.create({
      data: {
        name: parsed.data.name.trim(),
        categoryId,
        unitId: parsed.data.unitId,
        currentStock: parsed.data.currentStock,
        minStock: parsed.data.minStock,
        pricePerUnit: parsed.data.pricePerUnit,
      },
      include: { category: true, unit: true },
    });

    revalidatePath("/ingredients");
    revalidatePath("/dashboard");
    revalidatePath("/purchases");
    revalidatePath("/usages");

    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        categoryId: created.categoryId,
        categoryName: created.category.name,
        unitId: created.unitId,
        unitName: created.unit.name,
        unitSymbol: created.unit.symbol,
        currentStock: created.currentStock,
        minStock: created.minStock,
        pricePerUnit: created.pricePerUnit,
      },
    };
  } catch (err) {
    console.error("createIngredientAction error:", err);
    return { success: false, error: "Gagal menambahkan bahan baku ke database" };
  }
}

export async function updateIngredientAction(
  id: number,
  data: IngredientFormInput
): Promise<{
  success: boolean;
  data?: IngredientView;
  error?: string;
}> {
  const parsed = ingredientSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data bahan baku tidak valid",
    };
  }

  try {
    const categoryId = await resolveCategoryId(parsed.data.categoryName);
    const updated = await prisma.ingredient.update({
      where: { id },
      data: {
        name: parsed.data.name.trim(),
        categoryId,
        unitId: parsed.data.unitId,
        currentStock: parsed.data.currentStock,
        minStock: parsed.data.minStock,
        pricePerUnit: parsed.data.pricePerUnit,
      },
      include: { category: true, unit: true },
    });

    revalidatePath("/ingredients");
    revalidatePath("/dashboard");
    revalidatePath("/purchases");
    revalidatePath("/usages");

    return {
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        categoryId: updated.categoryId,
        categoryName: updated.category.name,
        unitId: updated.unitId,
        unitName: updated.unit.name,
        unitSymbol: updated.unit.symbol,
        currentStock: updated.currentStock,
        minStock: updated.minStock,
        pricePerUnit: updated.pricePerUnit,
      },
    };
  } catch (err) {
    console.error("updateIngredientAction error:", err);
    return { success: false, error: "Gagal memperbarui data bahan baku" };
  }
}

export async function deleteIngredientAction(id: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const [purchaseCount, usageCount] = await Promise.all([
      prisma.purchaseDetail.count({ where: { ingredientId: id } }),
      prisma.usageDetail.count({ where: { ingredientId: id } }),
    ]);

    if (purchaseCount > 0 || usageCount > 0) {
      return {
        success: false,
        error:
          "Bahan tidak dapat dihapus karena masih tercatat dalam riwayat pembelian atau pemakaian.",
      };
    }

    await prisma.ingredient.delete({ where: { id } });

    revalidatePath("/ingredients");
    revalidatePath("/dashboard");
    revalidatePath("/purchases");
    revalidatePath("/usages");

    return { success: true };
  } catch (err) {
    console.error("deleteIngredientAction error:", err);
    return { success: false, error: "Gagal menghapus bahan baku" };
  }
}

export async function createCategoryAction(name: string, description?: string): Promise<{
  success: boolean;
  data?: CategoryView;
  error?: string;
}> {
  const parsed = categorySchema.safeParse({ name, description });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Nama kategori tidak valid",
    };
  }

  try {
    const existing = await prisma.category.findUnique({
      where: { name: parsed.data.name.trim() },
    });
    if (existing) {
      return { success: false, error: "Kategori tersebut sudah ada di database" };
    }

    const created = await prisma.category.create({
      data: {
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
      },
    });

    revalidatePath("/ingredients");

    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        description: created.description || "",
      },
    };
  } catch (err) {
    console.error("createCategoryAction error:", err);
    return { success: false, error: "Gagal menambahkan kategori" };
  }
}

export async function createUnitAction(name: string, symbol: string): Promise<{
  success: boolean;
  data?: UnitView;
  error?: string;
}> {
  const parsed = unitSchema.safeParse({ name, symbol });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data satuan tidak valid",
    };
  }

  try {
    const existing = await prisma.unit.findUnique({
      where: { name: parsed.data.name.trim() },
    });
    if (existing) {
      return { success: false, error: "Satuan tersebut sudah ada di database" };
    }

    const created = await prisma.unit.create({
      data: {
        name: parsed.data.name.trim(),
        symbol: parsed.data.symbol.trim(),
      },
    });

    revalidatePath("/ingredients");

    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        symbol: created.symbol,
      },
    };
  } catch (err) {
    console.error("createUnitAction error:", err);
    return { success: false, error: "Gagal menambahkan satuan" };
  }
}
