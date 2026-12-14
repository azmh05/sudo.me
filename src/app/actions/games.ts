"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { removeGameFile } from "@/lib/game-storage";
import type { ActionResult } from "@/lib/types";

// Removes the game, its save (cascade) and its file.
export async function deleteGame(id: number): Promise<ActionResult> {
  await requireUser();
  const game = Number.isInteger(id) && id > 0 ? await db.game.findUnique({ where: { id } }) : null;
  if (!game) return { error: "That game is already gone." };
  await db.game.delete({ where: { id } });
  await removeGameFile(game.storageName);
  revalidatePath("/games");
  return { ok: true };
}
