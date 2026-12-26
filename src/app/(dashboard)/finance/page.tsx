import { getFinancePageDataAction } from "@/actions/finance";
import { FinanceClient } from "@/components/finance/finance-client";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const { transactions, periodLabel, periodKey, lastResetLabel } =
    await getFinancePageDataAction();

  return (
    <FinanceClient
      initialTransactions={transactions}
      periodLabel={periodLabel}
      periodKey={periodKey}
      initialLastResetLabel={lastResetLabel}
    />
  );
}
