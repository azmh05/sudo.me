import { SubTabs } from "../SubTabs";

export function FinanceTabs() {
  return (
    <SubTabs
      tabs={[
        { href: "/finance", label: "Overview" },
        { href: "/finance/bills", label: "Bills" },
        { href: "/finance/transactions", label: "Records" },
        { href: "/finance/accounts", label: "Accounts" },
        { href: "/finance/budget", label: "Budget" },
        { href: "/finance/categories", label: "Categories" },
      ]}
    />
  );
}
