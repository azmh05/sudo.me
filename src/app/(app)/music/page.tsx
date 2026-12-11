import { MusicLibrary } from "@/components/music/MusicLibrary";
import { PageHeader } from "@/components/ui";
import { getMusicLibrary, hasYouTubeKey } from "@/lib/music";

export const metadata = { title: "Music" };

export default async function MusicPage() {
  const { favourites, playlists } = await getMusicLibrary();
  return (
    <>
      <PageHeader title="Music" description="Search songs, keep your favourites and play them while you use the Hub." />
      <MusicLibrary favourites={favourites} playlists={playlists} canSearch={hasYouTubeKey()} />
    </>
  );
}
