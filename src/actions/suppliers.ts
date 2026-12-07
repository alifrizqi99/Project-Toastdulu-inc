"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { supplierSchema } from "@/schemas";
import { z } from "zod";

export type SupplierFormInput = z.infer<typeof supplierSchema>;

export interface SupplierView {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  rating: number;
  notes: string;
  items: string;
  purchaseCount: number;
}

export async function getSuppliersAction(): Promise<SupplierView[]> {
  const rows = await prisma.supplier.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      purchases: {
        include: {
          details: {
            include: {
              ingredient: true,
            },
          },
        },
      },
    },
  });

  return rows.map((sup) => {
    const suppliedNames = new Set<string>();
    for (const p of sup.purchases) {
      for (const d of p.details) {
        suppliedNames.add(d.ingredient.name);
      }
    }

    return {
      id: sup.id,
      name: sup.name,
      phone: sup.phone || "",
      email: sup.email || "",
      address: sup.address || "",
      rating: sup.rating,
      notes: sup.notes || "",
      items: suppliedNames.size > 0 ? Array.from(suppliedNames).join(", ") : sup.notes || "-",
      purchaseCount: sup.purchases.length,
    };
  });
}

export async function createSupplierAction(data: SupplierFormInput): Promise<{
  success: boolean;
  data?: SupplierView;
  error?: string;
}> {
  const parsed = supplierSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data supplier tidak valid",
    };
  }

  try {
    const created = await prisma.supplier.create({
      data: {
        name: parsed.data.name.trim(),
        phone: parsed.data.phone?.trim() || null,
        email: parsed.data.email?.trim() || null,
        address: parsed.data.address?.trim() || null,
        rating: parsed.data.rating,
        notes: parsed.data.notes?.trim() || null,
      },
    });

    revalidatePath("/suppliers");
    revalidatePath("/purchases");

    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        phone: created.phone || "",
        email: created.email || "",
        address: created.address || "",
        rating: created.rating,
        notes: created.notes || "",
        items: created.notes || "-",
        purchaseCount: 0,
      },
    };
  } catch (err) {
    console.error("createSupplierAction error:", err);
    return { success: false, error: "Gagal menyimpan data supplier ke database" };
  }
}

export async function updateSupplierAction(
  id: number,
  data: SupplierFormInput
): Promise<{
  success: boolean;
  data?: SupplierView;
  error?: string;
}> {
  const parsed = supplierSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Data supplier tidak valid",
    };
  }

  try {
    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        name: parsed.data.name.trim(),
        phone: parsed.data.phone?.trim() || null,
        email: parsed.data.email?.trim() || null,
        address: parsed.data.address?.trim() || null,
        rating: parsed.data.rating,
        notes: parsed.data.notes?.trim() || null,
      },
      include: {
        purchases: {
          include: {
            details: { include: { ingredient: true } },
          },
        },
      },
    });

    const suppliedNames = new Set<string>();
    for (const p of updated.purchases) {
      for (const d of p.details) {
        suppliedNames.add(d.ingredient.name);
      }
    }

    revalidatePath("/suppliers");
    revalidatePath("/purchases");

    return {
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone || "",
        email: updated.email || "",
        address: updated.address || "",
        rating: updated.rating,
        notes: updated.notes || "",
        items:
          suppliedNames.size > 0
            ? Array.from(suppliedNames).join(", ")
            : updated.notes || "-",
        purchaseCount: updated.purchases.length,
      },
    };
  } catch (err) {
    console.error("updateSupplierAction error:", err);
    return { success: false, error: "Gagal memperbarui data supplier" };
  }
}

export async function deleteSupplierAction(id: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const purchaseCount = await prisma.purchase.count({
      where: { supplierId: id },
    });

    if (purchaseCount > 0) {
      return {
        success: false,
        error: `Supplier tidak dapat dihapus karena memiliki ${purchaseCount} riwayat transaksi pembelian.`,
      };
    }

    await prisma.supplier.delete({ where: { id } });

    revalidatePath("/suppliers");
    revalidatePath("/purchases");

    return { success: true };
  } catch (err) {
    console.error("deleteSupplierAction error:", err);
    return { success: false, error: "Gagal menghapus data supplier" };
  }
}
