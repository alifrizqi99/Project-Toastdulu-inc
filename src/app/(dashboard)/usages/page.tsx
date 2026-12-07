import { getUsagesPageDataAction } from "@/actions/usages";
import { UsagesClient } from "@/components/usages/usages-client";

export const dynamic = "force-dynamic";

export default async function UsagesPage() {
  const { usages, ingredients } = await getUsagesPageDataAction();

  return <UsagesClient initialUsages={usages} ingredients={ingredients} />;
}
