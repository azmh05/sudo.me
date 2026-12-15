import { requireUser } from "@/lib/auth";
import { VehiclesManager } from "@/components/bills/VehiclesManager";
import { getAccountOptions, getCategoryOptions } from "@/lib/finance";
import { getVehicles } from "@/lib/vehicles";
import { PageHeader } from "@/components/ui";
import { ensureFinanceDefaults } from "@/lib/finance";

export const metadata = { title: "Maintenance" };

export default async function VehiclesPage() {
  await requireUser();
  await ensureFinanceDefaults();
  const [vehicles, accounts, categories] = await Promise.all([getVehicles(), getAccountOptions(), getCategoryOptions()]);
  return (
    <>
      <PageHeader title="Maintenance" description="Services for your vehicles, tracked by date and km." />
      <VehiclesManager vehicles={vehicles} accounts={accounts} categories={categories} />
    </>
  );
}
