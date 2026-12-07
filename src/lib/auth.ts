import { cookies } from "next/headers";
import { UserSession } from "@/types";
import {
  SESSION_COOKIE_NAME,
  SESSION_EXPIRATION_SECONDS,
  signToken,
  verifyToken,
} from "./jwt";

export { SESSION_COOKIE_NAME, SESSION_EXPIRATION_SECONDS, signToken, verifyToken };

/**
 * Create session cookie (Server Actions & Route Handlers)
 */
export async function createSession(user: UserSession): Promise<string> {
  const token = await signToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRATION_SECONDS,
  });

  return token;
}

/**
 * Get current session user from cookies
 */
export async function getSession(): Promise<UserSession | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifyToken<UserSession>(token);
    if (!payload || !payload.id || !payload.email) {
      return null;
    }

    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

/**
 * Destroy current session
 */
export async function destroySession(): Promise<void> {
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
