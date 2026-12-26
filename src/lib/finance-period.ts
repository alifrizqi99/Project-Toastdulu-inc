import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const FINANCE_RESET_SETTING_KEY = "finance_last_reset_at";

export function getCurrentMonthRange(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const periodLabel = referenceDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const periodKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  return { start, end, periodLabel, periodKey };
}

export function formatResetTimestamp(date: Date): string {
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Menghasilkan filter Prisma untuk transaksi keuangan pada periode aktif
 * (bulan berjalan, atau sejak reset manual terakhir jika dilakukan di bulan ini).
 */
export async function getActiveFinancePeriodFilter(): Promise<{
  where: Prisma.TransactionWhereInput;
  periodLabel: string;
  periodKey: string;
  lastResetLabel: string | null;
}> {
  const { start, end, periodLabel, periodKey } = getCurrentMonthRange();

  const resetSetting = await prisma.setting.findUnique({
    where: { key: FINANCE_RESET_SETTING_KEY },
  });

  let manualResetDate: Date | null = null;
  if (resetSetting?.value) {
    const parsedDate = new Date(resetSetting.value);
    if (!Number.isNaN(parsedDate.getTime()) && parsedDate > start && parsedDate <= end) {
      manualResetDate = parsedDate;
    }
  }

  const where: Prisma.TransactionWhereInput = {
    transactionDate: {
      gte: start,
      lte: end,
    },
    ...(manualResetDate ? { createdAt: { gt: manualResetDate } } : {}),
  };

  return {
    where,
    periodLabel,
    periodKey,
    lastResetLabel: manualResetDate ? formatResetTimestamp(manualResetDate) : null,
  };
}
