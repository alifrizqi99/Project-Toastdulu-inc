"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  CookingPot,
  Wallet,
  BarChart3,
  FileSpreadsheet,
  Settings,
  LogOut,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/layout/sidebar-context";
import { useAuth } from "@/components/layout/auth-context";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Supplier", href: "/suppliers", icon: Users },
  { name: "Bahan Baku", href: "/ingredients", icon: Package },
  { name: "Pembelian", href: "/purchases", icon: ShoppingCart },
  { name: "Pemakaian", href: "/usages", icon: CookingPot },
  { name: "Keuangan", href: "/finance", icon: Wallet },
  { name: "Diagram Keuangan", href: "/finance-chart", icon: BarChart3 },
  { name: "Laporan", href: "/reports", icon: FileSpreadsheet },
  { name: "Pengaturan", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggleSidebar, isMobileOpen, toggleMobile } = useSidebar();
  const { user, logout } = useAuth();

  const displayName = user?.name || "Admin TOAST,inc";
  const displayEmail = user?.email || "admin@toastinc.com";

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden animate-in fade-in duration-200"
          onClick={toggleMobile}
        />
      )}

      <aside
        className={cn(
          "border-r bg-card min-h-screen flex flex-col justify-between shadow-sm transition-all duration-300 ease-in-out z-50",
          // Desktop behavior
          "hidden md:flex shrink-0",
          isCollapsed ? "w-20 p-3" : "w-64 p-4",
          // Mobile drawer behavior
          isMobileOpen && "fixed inset-y-0 left-0 flex w-64 p-4 md:static"
        )}
      >
        <div className="space-y-6">
          {/* Brand Header */}
          {isCollapsed ? (
            <div className="flex flex-col items-center py-1">
              <button
                type="button"
                onClick={toggleSidebar}
                className="w-10 h-10 rounded-xl overflow-hidden bg-[#fbf8f1] hover:ring-2 hover:ring-amber-500/40 active:scale-95 flex items-center justify-center transition-all shadow-sm group cursor-pointer border border-amber-500/20"
                title="Buka / Perluas Sidebar"
              >
                <Image
                  src="/logo/toastdulu-logo.jpg"
                  alt="Logo toastdulu, inc."
                  width={40}
                  height={40}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#fbf8f1] flex items-center justify-center shrink-0 border border-amber-500/20 shadow-sm">
                  <Image
                    src="/logo/toastdulu-logo.jpg"
                    alt="Logo toastdulu, inc."
                    width={40}
                    height={40}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h1 className="font-bold text-lg leading-tight tracking-tight text-foreground">
                    TOAST<span className="text-amber-600">,inc</span>
                  </h1>
                  <p className="text-xs text-muted-foreground">Inventory & Finance</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                title="Ciutkan Sidebar"
              >
                <Menu className="w-5 h-5" />
              </Button>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navigation.map((item) => {
              const isActive =
                pathname === item.href || pathname?.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => isMobileOpen && toggleMobile()}
                  title={isCollapsed ? item.name : undefined}
                  className={cn(
                    "flex items-center rounded-lg text-sm font-medium transition-all duration-150",
                    isCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                    isActive
                      ? "bg-amber-500 text-white shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "shrink-0",
                      isCollapsed ? "w-5 h-5" : "w-4 h-4",
                      isActive ? "text-white" : "text-muted-foreground"
                    )}
                  />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer / User Profile & Logout */}
        <div className="pt-4 border-t space-y-2">
          <div
            className={cn(
              "rounded-lg bg-muted/60 flex items-center",
              isCollapsed ? "justify-center p-2" : "px-3 py-2 justify-between"
            )}
          >
            {!isCollapsed && (
              <div className="truncate pr-2">
                <p className="text-xs font-semibold text-foreground truncate">{displayName}</p>
                <p className="text-[11px] text-muted-foreground truncate">{displayEmail}</p>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title="Keluar dari sistem"
              className="p-1.5 rounded-md hover:bg-background text-muted-foreground hover:text-destructive transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

