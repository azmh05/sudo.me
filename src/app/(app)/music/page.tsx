import { requireUser } from "@/lib/auth";
import { MusicLibrary } from "@/components/music/MusicLibrary";
import { getMusicLibrary, getQuickPicks, getRecentPlays, hasYouTubeKey } from "@/lib/music";

export const metadata = { title: "Music" };

export default async function MusicPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const [library, picks, recent] = await Promise.all([getMusicLibrary(), getQuickPicks(), getRecentPlays()]);
  return <MusicLibrary {...library} picks={picks} recent={recent} canSearch={hasYouTubeKey()} />;
}
