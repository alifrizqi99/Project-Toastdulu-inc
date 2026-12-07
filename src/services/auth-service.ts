import { prisma } from "@/lib/prisma";
import * as bcrypt from "bcryptjs";
import { UserSession } from "@/types";

export interface AuthenticateResult {
  success: boolean;
  user?: UserSession;
  error?: string;
}

export async function authenticateUser(
  email: string,
  plainPassword: string
): Promise<AuthenticateResult> {
  if (!email || !plainPassword) {
    return {
      success: false,
      error: "Email dan password wajib diisi",
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        email: email.trim().toLowerCase(),
      },
    });

    if (!user) {
      return {
        success: false,
        error: "Email atau password yang Anda masukkan salah",
      };
    }

    const isMatch = await bcrypt.compare(plainPassword, user.password);
    if (!isMatch) {
      return {
        success: false,
        error: "Email atau password yang Anda masukkan salah",
      };
    }

    return {
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  } catch (error) {
    console.error("Database authentication error:", error);
    return {
      success: false,
      error: "Terjadi kesalahan pada sistem saat menghubungi database",
    };
  }
}
