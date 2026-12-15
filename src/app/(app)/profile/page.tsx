import { requireUser } from "@/lib/auth";
import { ProfileManager } from "@/components/profile/ProfileManager";
import { getProfile } from "@/lib/profile";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const { info, entries, photos } = await getProfile();
  return <ProfileManager info={info} entries={entries} photos={photos} userName={user.name} />;
}
