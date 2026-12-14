import { requireUser } from "@/lib/auth";
import { GamesManager } from "@/components/games/GamesManager";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/db";

export const metadata = { title: "Games" };

export default async function GamesPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const rows = await db.game.findMany({ orderBy: { title: "asc" } });
  const games = rows.map((g) => ({ id: g.id, title: g.title, sizeBytes: Number(g.sizeBytes), addedAt: g.createdAt.toISOString().slice(0, 10) }));
  return (
    <>
      <PageHeader title="Games" description="Upload PSP games you own and play them here, in the browser. Saves are kept on the Hub." />
      <GamesManager games={games} />
    </>
  );
}
