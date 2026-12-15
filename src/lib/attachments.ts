// Receipts and other files kept with a bill payment, an income/spending record, a vehicle service
// or a Profile entry. Encrypted on disk like Records files (storage/records), so backups include them.
import { hasEncryptionKey } from "./crypto";
import { db } from "./db";
import { detectFileType, MAX_FILE_BYTES, removeStoredFile, saveEncryptedFile } from "./storage";

export type AttachmentTarget = "billPayment" | "transaction" | "vehicleServiceLog" | "profileEntry";
export const ATTACHMENT_TARGETS: AttachmentTarget[] = ["billPayment", "transaction", "vehicleServiceLog", "profileEntry"];
export type AttachmentRow = { id: number; name: string; mimeType: string; size: number };

export const NO_KEY = "Encryption isn't set up yet: add ENCRYPTION_KEY to your .env file (see README), then restart the server.";
const MAX_PER_ITEM = 10;

const FIELD = {
  billPayment: "billPaymentId",
  transaction: "transactionId",
  vehicleServiceLog: "vehicleServiceLogId",
  profileEntry: "profileEntryId",
} as const;

export const toAttachmentRow = (a: { id: number; originalName: string; mimeType: string; size: number }): AttachmentRow => ({
  id: a.id,
  name: a.originalName,
  mimeType: a.mimeType,
  size: a.size,
});

async function targetExists(target: AttachmentTarget, id: number) {
  switch (target) {
    case "billPayment":
      return !!(await db.billPayment.findUnique({ where: { id }, select: { id: true } }));
    case "transaction":
      return !!(await db.transaction.findUnique({ where: { id }, select: { id: true } }));
    case "vehicleServiceLog":
      return !!(await db.vehicleServiceLog.findUnique({ where: { id }, select: { id: true } }));
    case "profileEntry":
      return !!(await db.profileEntry.findUnique({ where: { id }, select: { id: true } }));
  }
}

// Checks and saves one uploaded file. Returns an error message, or null when saved (or no file was chosen).
export async function attachFile(target: AttachmentTarget, id: number, file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!hasEncryptionKey()) return NO_KEY;
  if (file.size > MAX_FILE_BYTES) return "That file is over 8 MB. Try a smaller scan or photo.";
  if (!(await targetExists(target, id))) return "This item no longer exists.";

  const data = Buffer.from(await file.arrayBuffer());
  const mimeType = detectFileType(data);
  if (!mimeType) return "Only PDF, JPG, PNG or WebP files can be attached.";
  if ((await db.attachment.count({ where: { [FIELD[target]]: id } })) >= MAX_PER_ITEM) return `This already has ${MAX_PER_ITEM} files.`;

  const storageName = await saveEncryptedFile(data);
  try {
    await db.attachment.create({
      data: {
        [FIELD[target]]: id,
        originalName: (file.name || "file").replace(/[\\/\0]/g, "_").slice(0, 255),
        mimeType,
        size: data.length,
        storageName,
      },
    });
  } catch (e) {
    await removeStoredFile(storageName);
    throw e;
  }
  return null;
}

// Quick checks before saving the item itself, so a bad file doesn't leave a half-saved payment.
export function checkFile(file: FormDataEntryValue | null): string | null {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!hasEncryptionKey()) return NO_KEY;
  if (file.size > MAX_FILE_BYTES) return "That file is over 8 MB. Try a smaller scan or photo.";
  return null;
}

// Removes the encrypted files of attachments that are about to disappear with their item.
export async function removeAttachmentFiles(where: Partial<Record<(typeof FIELD)[AttachmentTarget], number | { in: number[] }>>) {
  const rows = await db.attachment.findMany({ where, select: { storageName: true } });
  for (const r of rows) await removeStoredFile(r.storageName);
}
