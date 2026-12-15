"use server";

import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { rawDb as db } from "@/lib/db";
import { describeDevice } from "@/lib/device";
import { checkOwnerPassword } from "@/lib/password-check";
import { notifyNewLogin } from "@/lib/notify/push";
import { lockVault } from "@/lib/vault";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "@/lib/session";

export type FormState = { error?: string } | undefined;

const MIN_PASSWORD = 10;

async function startSession(userId: number, ver: number) {
  const token = await signSession({ userId, ver });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
}

async function userAgent() {
  return (await headers()).get("user-agent")?.slice(0, 255) ?? null;
}

// First run only: create the owner account.
export async function setupAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if ((await db.user.count()) > 0) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!name) return { error: "Please enter your name." };
  if (name.length > 80) return { error: "Name is too long." };
  if (password.length < MIN_PASSWORD)
    return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  if (password !== confirm) return { error: "Passwords don't match." };

  const user = await db.user.create({
    data: { name, passwordHash: await bcrypt.hash(password, 12) },
  });
  await startSession(user.id, user.sessionVersion);
  redirect("/");
}

export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ua = await userAgent();
  const r = await checkOwnerPassword(String(formData.get("password") ?? ""), ua);
  if (r.error !== undefined) return { error: r.error };
  await startSession(r.user.id, r.user.sessionVersion);
  void notifyNewLogin(describeDevice(ua)).catch(() => {}); // push alert to your devices
  redirect("/");
}

export async function logoutAction() {
  lockVault();
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
