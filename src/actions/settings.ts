"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, createSession } from "@/lib/auth";
import * as bcrypt from "bcryptjs";

export interface SettingsPageData {
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  currency: string;
  adminName: string;
  adminEmail: string;
}

export async function getSettingsPageDataAction(): Promise<SettingsPageData> {
  const [settingsRows, session] = await Promise.all([
    prisma.setting.findMany(),
    getSession(),
  ]);

  const map = new Map<string, string>();
  for (const row of settingsRows) {
    map.set(row.key, row.value);
  }

  let adminName = session?.name || "Admin TOAST,inc";
  let adminEmail = session?.email || "admin@toastinc.com";

  if (session?.id) {
    const dbUser = await prisma.user.findUnique({ where: { id: session.id } });
    if (dbUser) {
      adminName = dbUser.name;
      adminEmail = dbUser.email;
    }
  }

  return {
    businessName: map.get("BUSINESS_NAME") || "TOAST,inc",
    businessPhone: map.get("BUSINESS_PHONE") || "+62 812-9876-5432",
    businessAddress:
      map.get("BUSINESS_ADDRESS") || "Jl. Boulevard Kampus No. 45, Sentra Kuliner",
    currency: map.get("CURRENCY") || "IDR",
    adminName,
    adminEmail,
  };
}

export async function updateBusinessProfileAction(input: {
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  currency: string;
}): Promise<{ success: boolean; error?: string }> {
  if (!input.businessName.trim()) {
    return { success: false, error: "Nama usaha tidak boleh kosong" };
  }

  try {
    const entries = [
      { key: "BUSINESS_NAME", value: input.businessName.trim() },
      { key: "BUSINESS_PHONE", value: input.businessPhone.trim() },
      { key: "BUSINESS_ADDRESS", value: input.businessAddress.trim() },
      { key: "CURRENCY", value: input.currency.trim() || "IDR" },
    ];

    await prisma.$transaction(
      entries.map((entry) =>
        prisma.setting.upsert({
          where: { key: entry.key },
          update: { value: entry.value },
          create: entry,
        })
      )
    );

    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    console.error("updateBusinessProfileAction error:", err);
    return { success: false, error: "Gagal menyimpan profil usaha ke database" };
  }
}

export async function updateAdminAccountAction(input: {
  name: string;
  email: string;
}): Promise<{ success: boolean; error?: string }> {
  if (!input.name.trim()) {
    return { success: false, error: "Nama admin tidak boleh kosong" };
  }
  if (!input.email.includes("@")) {
    return { success: false, error: "Format email tidak valid" };
  }

  const session = await getSession();
  if (!session?.id) {
    return { success: false, error: "Sesi login tidak ditemukan" };
  }

  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existingWithEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingWithEmail && existingWithEmail.id !== session.id) {
      return { success: false, error: "Email tersebut sudah digunakan akun lain" };
    }

    const updated = await prisma.user.update({
      where: { id: session.id },
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
      },
    });

    // Refresh session cookie with updated name & email
    await createSession({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err) {
    console.error("updateAdminAccountAction error:", err);
    return { success: false, error: "Gagal memperbarui akun administrator" };
  }
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: boolean; error?: string }> {
  if (!input.currentPassword) {
    return { success: false, error: "Password saat ini wajib diisi" };
  }
  if (input.newPassword.length < 6) {
    return { success: false, error: "Password baru minimal 6 karakter" };
  }

  const session = await getSession();
  if (!session?.id) {
    return { success: false, error: "Sesi login tidak ditemukan" };
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) {
      return { success: false, error: "Akun tidak ditemukan" };
    }

    const isMatch = await bcrypt.compare(input.currentPassword, user.password);
    if (!isMatch) {
      return { success: false, error: "Password saat ini yang Anda masukkan salah" };
    }

    const newHash = await bcrypt.hash(input.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: newHash },
    });

    return { success: true };
  } catch (err) {
    console.error("changePasswordAction error:", err);
    return { success: false, error: "Gagal mengubah password di database" };
  }
}
