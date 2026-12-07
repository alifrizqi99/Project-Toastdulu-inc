import { getSuppliersAction } from "@/actions/suppliers";
import { SuppliersClient } from "@/components/suppliers/suppliers-client";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const initialSuppliers = await getSuppliersAction();

  return <SuppliersClient initialSuppliers={initialSuppliers} />;
}
