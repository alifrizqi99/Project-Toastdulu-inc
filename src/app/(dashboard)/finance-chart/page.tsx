import { getFinanceChartDataAction } from "@/actions/finance";
import { FinanceChartClient } from "@/components/finance/finance-chart-client";

export const dynamic = "force-dynamic";

export default async function FinanceChartPage() {
  const transactions = await getFinanceChartDataAction();

  return <FinanceChartClient transactions={transactions} />;
}
