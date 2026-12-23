import { SettingsFrame } from "@/components/settings/SettingsFrame";
import { requireUser } from "@/lib/auth";
import { listBackups } from "@/lib/backup";
import { getNotificationPrefs } from "@/lib/notify/push";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [backups, prefs] = await Promise.all([listBackups(), getNotificationPrefs()]);
  const kinds = [prefs.bills, prefs.documents, prefs.health, prefs.planner, prefs.overdueTasks, prefs.dailySummary, prefs.loginAlerts];
  return (
    <SettingsFrame lastBackup={backups[0]?.createdAt ?? null} lockMinutes={user.idleLockMinutes} notify={{ on: kinds.filter(Boolean).length, of: kinds.length, from: prefs.summaryTime }}>
      {children}
    </SettingsFrame>
  );
}
