import { Sidebar } from "@/components/layout/sidebar";
import { ToastProvider } from "@/components/ui/toast";
import { SidebarProvider } from "@/components/layout/sidebar-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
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
  );
}
