import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { MobileNav } from "@/components/MobileNav";
import { Dock } from "@/components/Dock";
import { IdleLock } from "@/components/IdleLock";
import { LayoutModeProvider } from "@/components/LayoutMode";
import { MusicProvider } from "@/components/music/MusicProvider";
import { SearchPalette } from "@/components/SearchPalette";
import { maybeAutoBackup } from "@/lib/backup";
import { getAccountOptions, getCategoryOptions } from "@/lib/finance";
import { getFavouriteIds } from "@/lib/music";
import { getCurrentPhotoId } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  void maybeAutoBackup(); // daily backup, runs in the background
  const [photoId, accounts, categories, favouriteIds] = await Promise.all([
    getCurrentPhotoId(),
    getAccountOptions(),
    getCategoryOptions(),
    getFavouriteIds(),
  ]);

  const layout = (await cookies()).get("ui")?.value === "widgets" ? "widgets" : "mac";

  return (
    <LayoutModeProvider initial={layout}>
    {/* MusicProvider keeps a song playing while you move between pages. */}
    <MusicProvider favouriteIds={favouriteIds}>
      <AppShell
        sidebar={<Sidebar />}
        topbar={<TopBar userName={user.name} photoId={photoId} accounts={accounts} categories={categories} />}
      >
        {children}
      </AppShell>
      <Dock />
      <MobileNav />
      <SearchPalette />
      <IdleLock minutes={user.idleLockMinutes} />
    </MusicProvider>
    </LayoutModeProvider>
  );
}
