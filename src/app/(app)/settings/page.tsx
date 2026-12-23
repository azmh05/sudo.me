import { Appearance } from "@/components/settings/Appearance";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser();
  return <Appearance />;
}
