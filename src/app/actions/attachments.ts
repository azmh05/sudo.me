"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { ATTACHMENT_TARGETS, attachFile, type AttachmentTarget } from "@/lib/attachments";
import { db } from "@/lib/db";
import { removeStoredFile } from "@/lib/storage";
import type { ActionResult } from "@/lib/types";

// Adds a file to something that's already saved (a paid bill, a record, a service, a Profile entry).
export async function uploadAttachment(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireUser();
  const target = String(fd.get("target") ?? "") as AttachmentTarget;
  const id = Number(fd.get("id"));
  if (!ATTACHMENT_TARGETS.includes(target) || !Number.isInteger(id) || id <= 0) return { error: "Something went wrong. Refresh and try again." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to attach." };
  const error = await attachFile(target, id, file);
  if (error) return { error };
  revalidatePath("/", "layout");
  return { ok: true, message: "File attached." };
}

export async function deleteAttachment(id: number): Promise<ActionResult> {
  await requireUser();
  const a = await db.attachment.findUnique({ where: { id } });
  if (!a) return { ok: true };
  await db.attachment.delete({ where: { id } });
  await removeStoredFile(a.storageName);
  revalidatePath("/", "layout");
  return { ok: true, message: "File removed." };
}
