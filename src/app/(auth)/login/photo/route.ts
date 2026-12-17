import { db } from "@/lib/db";
import { getCurrentPhotoId } from "@/lib/profile";
import { readEncryptedFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

// The profile picture shown on the login screen. Only the picture chosen in Profile is served here
// (never older ones), so the login screen can show it before you sign in, as a Mac does.
export async function GET() {
  const id = await getCurrentPhotoId();
  const photo = id ? await db.profilePhoto.findUnique({ where: { id } }) : null;
  if (!photo) return new Response("Not found", { status: 404 });
  try {
    const data = await readEncryptedFile(photo.storageName);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": photo.mimeType, "Cache-Control": "private, no-cache" },
    });
  } catch {
    return new Response("Couldn't open picture", { status: 500 });
  }
}
