import { requireUser } from "@/lib/auth";
import { RecordsManager } from "@/components/records/RecordsManager";
import { hasEncryptionKey } from "@/lib/crypto";
import { getRecords } from "@/lib/records";

export const metadata = { title: "Records" };

export default async function RecordsPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const records = await getRecords();
  return <RecordsManager records={records} keyReady={hasEncryptionKey()} />;
}
