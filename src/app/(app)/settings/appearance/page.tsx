import { Appearance } from "@/components/settings/Appearance";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Appearance" };

export default async function AppearancePage() {
  await requireUser();
  return <Appearance />;
}
