import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getCurrentPhotoId } from "@/lib/profile";
import { LampLogin } from "./LampLogin";

export const metadata = { title: "Unlock" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const owner = await db.user.findFirst({ select: { name: true } });
  if (!owner) redirect("/setup");
  if (await getCurrentUser()) redirect("/");

  const photoId = await getCurrentPhotoId();
  return <LampLogin name={owner.name} photo={photoId ? `/login/photo?v=${photoId}` : null} />;
}
