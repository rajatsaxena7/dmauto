"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";

export async function disconnectInstagram(slug: string) {
  const user = await getCurrentUser();
  if (!user) return;

  await db.integration.deleteMany({ where: { userId: user.id, name: "INSTAGRAM" } });
  revalidatePath(`/dashboard/${slug}/integrations`);
}
