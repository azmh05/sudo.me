import { requireUser } from "@/lib/auth";
import { AccountsManager } from "@/components/finance/AccountsManager";
import { getAccountsWithBalances } from "@/lib/finance";

export const metadata = { title: "Accounts" };

export default async function AccountsPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const accounts = await getAccountsWithBalances();
  return <AccountsManager accounts={accounts} />;
}
