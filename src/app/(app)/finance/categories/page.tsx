import { FinancePage } from "@/components/finance/FinancePage";
import { requireUser } from "@/lib/auth";
import { getFinancePage } from "@/lib/finance-page";

export const metadata = { title: "Categories" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  return <FinancePage data={await getFinancePage("categories", await searchParams)} />;
}
