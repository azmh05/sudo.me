// Checks the owner's password, with the "5 wrong tries = locked for 15 minutes" rule.
// Used by the login page and by the auto-lock screen.
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { rawDb as db } from "./db";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

type User = NonNullable<Awaited<ReturnType<typeof db.user.findFirst>>>;

export async function checkOwnerPassword(password: string, ua: string | null): Promise<{ error: string; user?: undefined } | { error?: undefined; user: User }> {
  const user = await db.user.findFirst();
  if (!user) redirect("/setup");

  // Take one attempt in a single database step before checking the password, so guesses
  // sent at the same moment can't all slip in under the limit.
  const now = new Date();
  const { count: allowed } = await db.user.updateMany({
    where: {
      id: user.id,
      failedAttempts: { lt: MAX_ATTEMPTS },
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    data: { failedAttempts: { increment: 1 } },
  });
  if (!allowed) {
    const fresh = await db.user.findUnique({ where: { id: user.id }, select: { lockedUntil: true } });
    const mins = Math.max(1, Math.ceil(((fresh?.lockedUntil?.getTime() ?? Date.now()) - Date.now()) / 60000));
    return { error: `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const ok = password.length > 0 && (await bcrypt.compare(password, user.passwordHash));

  if (!ok) {
    const { failedAttempts: attempts } = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { failedAttempts: true },
    });
    const lock = attempts >= MAX_ATTEMPTS;
    if (lock) {
      await db.user.update({
        where: { id: user.id },
        data: { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) },
      });
    }
    await db.loginLog.create({ data: { success: false, userAgent: ua } });
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return {
      error: lock
        ? `Too many wrong attempts. Locked for ${LOCK_MINUTES} minutes.`
        : `Incorrect password. ${MAX_ATTEMPTS - attempts} attempt${MAX_ATTEMPTS - attempts === 1 ? "" : "s"} left.`,
    };
  }

  await db.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await db.loginLog.create({ data: { success: true, userAgent: ua } });
  return { user };
}
