"use server";

import { getDashboardData, DashboardData } from "@/services/dashboard-service";

export async function fetchDashboardDataAction(): Promise<{
  success: boolean;
  data?: DashboardData;
  error?: string;
}> {
  try {
    const data = await getDashboardData();
    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error("Dashboard Server Action error:", error);
    return {
      success: false,
      error: "Gagal memuat data ringkasan dashboard",
    };
  }
}
