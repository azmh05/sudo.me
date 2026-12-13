import { requireUser } from "@/lib/auth";
import { TasksManager } from "@/components/planner/TasksManager";
import { getTaskList } from "@/lib/planner";

export const metadata = { title: "Tasks" };

export default async function TasksPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  return <TasksManager tasks={await getTaskList()} />;
}
