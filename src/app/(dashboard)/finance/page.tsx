import { getFinancePageDataAction } from "@/actions/finance";
import { FinanceClient } from "@/components/finance/finance-client";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const initialTransactions = await getFinancePageDataAction();

  return <FinanceClient initialTransactions={initialTransactions} />;
}
