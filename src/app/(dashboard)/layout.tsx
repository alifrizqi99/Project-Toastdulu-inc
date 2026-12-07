import { Sidebar } from "@/components/layout/sidebar";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarProvider } from "@/components/layout/sidebar-context";
import { AuthProvider } from "@/components/layout/auth-context";
import { getSession } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSession();

  return (
    <AuthProvider initialUser={user}>
      <ToastProvider>
        <SidebarProvider>
          <div className="flex min-h-screen bg-background">
            <Sidebar />
            <main className="flex-1 flex flex-col min-w-0 overflow-y-auto w-full">
              {children}
            </main>
          </div>
        </SidebarProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
