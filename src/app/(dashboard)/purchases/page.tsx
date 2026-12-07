import { getPurchasesPageDataAction } from "@/actions/purchases";
import { PurchasesClient } from "@/components/purchases/purchases-client";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const { purchases, suppliers, ingredients } = await getPurchasesPageDataAction();

  return (
    <PurchasesClient
      initialPurchases={purchases}
      suppliers={suppliers}
      ingredients={ingredients}
    />
  );
}
