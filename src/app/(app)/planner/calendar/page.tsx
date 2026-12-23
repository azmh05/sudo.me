import { PlannerPage } from "@/components/planner/PlannerPage";
import { requireUser } from "@/lib/auth";
import { getPlannerPage } from "@/lib/planner-page";

export const metadata = { title: "Calendar" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  return <PlannerPage data={await getPlannerPage("calendar", await searchParams)} />;
}
