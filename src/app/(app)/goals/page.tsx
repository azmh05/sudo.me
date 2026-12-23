import { requireUser } from "@/lib/auth";
import { GoalsManager } from "@/components/goals/GoalsManager";
import { averageMonthlySpending, getGoals } from "@/lib/goals";

export const metadata = { title: "Goals" };

export default async function GoalsPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const [goals, avgSpending] = await Promise.all([getGoals(), averageMonthlySpending()]);
  return <GoalsManager goals={goals} avgSpending={avgSpending} />;
}
