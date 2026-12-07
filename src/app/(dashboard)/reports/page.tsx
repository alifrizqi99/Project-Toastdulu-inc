import { getReportFilterOptionsAction } from "@/actions/reports";
import { ReportsClient } from "@/components/reports/reports-client";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { categories, suppliers } = await getReportFilterOptionsAction();

  return <ReportsClient categories={categories} suppliers={suppliers} />;
}
