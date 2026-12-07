"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { UserSession } from "@/types";
import { logoutAction, getCurrentUserAction } from "@/actions/auth";

interface AuthContextType {
  user: UserSession | null;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  logout: async () => {},
  isLoading: true,
});

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: UserSession | null;
}) {
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(initialUser);
  const [isLoading, setIsLoading] = useState(!initialUser);

  useEffect(() => {
    if (!initialUser) {
      getCurrentUserAction()
        .then((userData) => {
          setUser(userData);
        })
        .catch(() => setUser(null))
        .finally(() => setIsLoading(false));
    }
  }, [initialUser]);

  const logout = async () => {
    try {
      await logoutAction();
    } catch (err) {
      console.error("Logout error:", err);
    }
    setUser(null);
    router.push("/login");
    router.refresh();
  };

  return (
    <AuthContext.Provider value={{ user, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
