"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { checkAutomationLimit } from "@/lib/usage";

export async function createAutomation(slug: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const withinLimit = await checkAutomationLimit(user.id);
  if (!withinLimit) redirect(`/dashboard/${slug}/automations?error=limit`);

  const name = z.string().min(1).max(100).parse(formData.get("name"));

  const automation = await db.automation.create({ data: { userId: user.id, name } });

  revalidatePath(`/dashboard/${slug}/automations`);
  redirect(`/dashboard/${slug}/automations/${automation.id}`);
}

export async function setAutomationActive(slug: string, automationId: string, active: boolean) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  await db.automation.update({ where: { id: automationId, userId: user.id }, data: { active } });
  revalidatePath(`/dashboard/${slug}/automations`);
  revalidatePath(`/dashboard/${slug}/automations/${automationId}`);
}

export async function deleteAutomation(slug: string, automationId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  await db.automation.delete({ where: { id: automationId, userId: user.id } });
  revalidatePath(`/dashboard/${slug}/automations`);
  redirect(`/dashboard/${slug}/automations`);
}

export async function addKeyword(slug: string, automationId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const word = z.string().min(1).max(100).parse(formData.get("word"));

  const automation = await db.automation.findUnique({ where: { id: automationId, userId: user.id } });
  if (!automation) throw new Error("Automation not found");

  await db.keyword.upsert({
    where: { automationId_word: { automationId, word } },
    create: { automationId, word },
    update: {},
  });

  revalidatePath(`/dashboard/${slug}/automations/${automationId}`);
}

export async function deleteKeyword(slug: string, automationId: string, keywordId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const automation = await db.automation.findUnique({ where: { id: automationId, userId: user.id } });
  if (!automation) throw new Error("Automation not found");

  await db.keyword.delete({ where: { id: keywordId, automationId } });
  revalidatePath(`/dashboard/${slug}/automations/${automationId}`);
}

const postToggleSchema = z.object({
  postid: z.string().min(1),
  caption: z.string().max(500).optional().or(z.literal("")),
  media: z.string().max(2000).optional().or(z.literal("")).default(""),
  mediaType: z.enum(["IMAGE", "VIDEO", "CAROSEL_ALBUM"]).default("IMAGE"),
});

/**
 * Adds or removes an Instagram post from an automation's targeted posts.
 * An automation with no targeted posts runs on every post; once at least one
 * post is selected, only comments on those posts trigger the automation.
 */
export async function togglePost(slug: string, automationId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const automation = await db.automation.findUnique({ where: { id: automationId, userId: user.id } });
  if (!automation) throw new Error("Automation not found");

  const data = postToggleSchema.parse({
    postid: formData.get("postid"),
    caption: formData.get("caption") ?? "",
    media: formData.get("media") ?? "",
    mediaType: formData.get("mediaType") ?? "IMAGE",
  });

  const existing = await db.post.findFirst({ where: { automationId, postid: data.postid } });

  if (existing) {
    await db.post.delete({ where: { id: existing.id } });
  } else {
    await db.post.create({
      data: {
        automationId,
        postid: data.postid,
        caption: data.caption || null,
        media: data.media,
        mediaType: data.mediaType,
      },
    });
  }

  revalidatePath(`/dashboard/${slug}/automations/${automationId}`);
}

const listenerSchema = z.object({
  listener: z.enum(["MESSAGE", "SMARTAI"]),
  prompt: z.string().min(1).max(4000),
  commentReply: z.string().max(1000).optional().or(z.literal("")),
});

export async function upsertListener(slug: string, automationId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const automation = await db.automation.findUnique({ where: { id: automationId, userId: user.id } });
  if (!automation) throw new Error("Automation not found");

  const data = listenerSchema.parse({
    listener: formData.get("listener"),
    prompt: formData.get("prompt"),
    commentReply: formData.get("commentReply") ?? "",
  });

  await db.listener.upsert({
    where: { automationId },
    create: { automationId, listener: data.listener, prompt: data.prompt, commentReply: data.commentReply || null },
    update: { listener: data.listener, prompt: data.prompt, commentReply: data.commentReply || null },
  });

  revalidatePath(`/dashboard/${slug}/automations/${automationId}`);
}
