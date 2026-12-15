import { requireUser } from "@/lib/auth";
import { getVault } from "@/app/actions/vault";
import { VaultManager } from "@/components/vault/VaultManager";

export const metadata = { title: "Vault" };

export default async function VaultPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  return <VaultManager initial={await getVault()} />;
}
