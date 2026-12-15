import { NextResponse, type NextRequest } from "next/server";
import { checkOwnerPassword } from "@/lib/password-check";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

// Used by the auto-lock screen: checks the password and signs back in
// without reloading the page, so music keeps playing.
export async function POST(req: NextRequest) {
  if (!sameSite(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { password?: unknown };
  const ua = req.headers.get("user-agent")?.slice(0, 255) ?? null;
  const r = await checkOwnerPassword(typeof body.password === "string" ? body.password : "", ua);
  if (r.error !== undefined) return NextResponse.json({ error: r.error }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await signSession({ userId: r.user.id, ver: r.user.sessionVersion }), sessionCookieOptions);
  return res;
}

// Only accept calls made by this site's own pages.
function sameSite(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  return !site || site === "same-origin";
}
