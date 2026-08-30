"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { sendDirectMessage } from "@/lib/instagram";

export async function sendManualReply(slug: string, conversationId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const content = z.string().min(1).max(2000).parse(formData.get("content"));

  const conversation = await db.conversation.findUnique({ where: { id: conversationId, userId: user.id } });
  if (!conversation) throw new Error("Conversation not found");

  const integration = await db.integration.findUnique({
    where: { userId_name: { userId: user.id, name: "INSTAGRAM" } },
  });
  if (!integration?.token || !integration.instagramId) throw new Error("Instagram is not connected");

  await sendDirectMessage(integration.instagramId, integration.token, conversation.instagramScopedId, content);

  await db.message.create({
    data: { conversationId: conversation.id, sender: "AGENT", content },
  });

  await db.conversation.update({
    where: { id: conversation.id },
    data: { status: "OPEN", lastMessageAt: new Date() },
  });

  revalidatePath(`/dashboard/${slug}/conversations/${conversationId}`);
}

export async function setConversationStatus(slug: string, conversationId: string, status: "CLOSED" | "OPEN") {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  await db.conversation.update({
    where: { id: conversationId, userId: user.id },
    data: { status },
  });

  revalidatePath(`/dashboard/${slug}/conversations/${conversationId}`);
  revalidatePath(`/dashboard/${slug}/conversations`);
}
