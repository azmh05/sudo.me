import { requireUser } from "@/lib/auth";
import { VehiclesManager } from "@/components/vehicles/VehiclesManager";
import { ensureFinanceDefaults, getAccountOptions, getCategoryOptions } from "@/lib/finance";
import { getVehicles } from "@/lib/vehicles";

export const metadata = { title: "Maintenance" };

export default async function VehiclesPage() {
  await requireUser();
  await ensureFinanceDefaults();
  const [vehicles, accounts, categories] = await Promise.all([getVehicles(), getAccountOptions(), getCategoryOptions()]);
  return <VehiclesManager vehicles={vehicles} accounts={accounts} categories={categories} />;
}
