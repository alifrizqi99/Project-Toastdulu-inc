"use client";

import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/layout/auth-context";
import { useSidebar } from "@/components/layout/sidebar-context";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onSearch?: (query: string) => void;
}

export function Header({
  title = "Dashboard",
  subtitle = "Selamat datang di Sistem Informasi TOAST,inc",
}: HeaderProps) {
  const { user } = useAuth();
  const { toggleMobile } = useSidebar();
  const displayName = user?.name || "Admin TOAST,inc";
  const displayEmail = user?.email || "admin@toastinc.com";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "AD";

  return (
    <header className="h-16 border-b bg-card/50 backdrop-blur px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMobile}
          className="md:hidden h-9 w-9 text-muted-foreground hover:text-foreground shrink-0"
          title="Buka Menu"
        >
          <Menu className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-lg font-semibold text-foreground tracking-tight">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 relative">
        {/* User Profile Pill */}
        <div className="hidden sm:flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-xs ring-1 ring-amber-500/20">
            {initials}
          </div>
          <div className="text-left hidden md:block">
            <p className="text-xs font-semibold text-foreground leading-none">{displayName}</p>
            <p className="text-[10px] text-muted-foreground leading-none mt-1">{displayEmail}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
