"use server";

import { z } from "zod";
import { loginSchema } from "@/schemas";
import { authenticateUser } from "@/services/auth-service";
import { createSession, destroySession, getSession } from "@/lib/auth";
import { UserSession } from "@/types";

export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthActionResult {
  success: boolean;
  user?: UserSession;
  error?: string;
}

export async function loginAction(
  data: LoginInput
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Input tidak valid",
    };
  }

  const { email, password } = parsed.data;
  const authResult = await authenticateUser(email, password);

  if (!authResult.success || !authResult.user) {
    return {
      success: false,
      error: authResult.error || "Email atau password salah",
    };
  }

  await createSession(authResult.user);

  return {
    success: true,
    user: authResult.user,
  };
}

export async function logoutAction(): Promise<{ success: boolean }> {
  await destroySession();
  return { success: true };
}

export async function getCurrentUserAction(): Promise<UserSession | null> {
  return await getSession();
}
