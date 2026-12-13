import { requireUser } from "@/lib/auth";
import { CategoriesManager } from "@/components/finance/CategoriesManager";
import { getCategoryOptions } from "@/lib/finance";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const categories = await getCategoryOptions();
  return <CategoriesManager categories={categories} />;
}
