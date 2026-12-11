import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { IdleLock } from "@/components/IdleLock";
import { MusicProvider } from "@/components/music/MusicProvider";
import { SearchPalette } from "@/components/SearchPalette";
import { TodayPanel } from "@/components/TodayPanel";
import { maybeAutoBackup } from "@/lib/backup";
import { getAccountOptions, getCategoryOptions } from "@/lib/finance";
import { getFavouriteIds } from "@/lib/music";
import { getCurrentPhotoId } from "@/lib/profile";
import { RAIL_COOKIE, TODAY_COOKIE } from "@/lib/ui-prefs";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  void maybeAutoBackup(); // daily backup, runs in the background
  const jar = await cookies();
  const [photoId, accounts, categories, favouriteIds] = await Promise.all([
    getCurrentPhotoId(),
    getAccountOptions(),
    getCategoryOptions(),
    getFavouriteIds(),
  ]);
  const showToday = jar.get(TODAY_COOKIE)?.value !== "0";

  return (
    // MusicProvider keeps a song playing while you move between pages.
    <MusicProvider favouriteIds={favouriteIds}>
      <AppShell
        initialToday={showToday}
        sidebar={
          <Sidebar
            userName={user.name}
            photoId={photoId}
            initialRail={jar.get(RAIL_COOKIE)?.value === "1"}
            accounts={accounts}
            categories={categories}
          />
        }
        today={<TodayPanel />}
      >
        {children}
      </AppShell>
      <MobileNav />
      <SearchPalette />
      <IdleLock minutes={user.idleLockMinutes} />
    </MusicProvider>
  );
}
