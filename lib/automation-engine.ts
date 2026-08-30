import "server-only";
import { db } from "@/lib/prisma";
import { sendDirectMessage, refreshLongLivedTokenIfNeeded } from "@/lib/instagram";
import { generateReply } from "@/lib/gemini";
import { canSendAiReply, incrementAiReplyUsage } from "@/lib/usage";
import type { Automation, Keyword, Listener, Post } from "@/lib/generated/prisma/client";
import type { MESSAGE_SENDER } from "@/lib/generated/prisma/enums";

const FALLBACK_MESSAGE = "Thanks for reaching out! A team member will get back to you shortly.";
const HISTORY_LIMIT = 10;

type AutomationWithTriggers = Automation & { keywords: Keyword[]; listener: Listener | null; posts?: Post[] };

function matchAutomation(automations: AutomationWithTriggers[], text: string): AutomationWithTriggers | null {
  const lowerText = text.toLowerCase();
  for (const automation of automations) {
    if (automation.keywords.some((k) => lowerText.includes(k.word.toLowerCase()))) {
      return automation;
    }
  }
  return null;
}

interface ResolvedReply {
  automation: AutomationWithTriggers;
  listener: Listener;
  reply: string;
  usedAi: boolean;
  needsHuman: boolean;
}

/**
 * Shared by the real Instagram webhook path and the in-dashboard test console:
 * matches an automation by keyword and computes what the reply would be,
 * without sending anything or writing to Conversation/Message.
 */
async function resolveReply(args: {
  userId: string;
  text: string;
  customerId: string;
  history: { sender: MESSAGE_SENDER; content: string }[];
}): Promise<ResolvedReply | null> {
  const automations = await db.automation.findMany({
    where: { userId: args.userId, active: true },
    include: { keywords: true, listener: true },
  });

  const automation = matchAutomation(automations, args.text);
  if (!automation?.listener) return null;
  const listener = automation.listener;

  if (listener.listener === "MESSAGE") {
    return { automation, listener, reply: listener.prompt, usedAi: false, needsHuman: false };
  }

  const { allowed } = await canSendAiReply(args.userId);
  if (!allowed) {
    return { automation, listener, reply: FALLBACK_MESSAGE, usedAi: false, needsHuman: true };
  }

  const reply = await generateReply({
    userId: args.userId,
    customerInstagramId: args.customerId,
    listenerPrompt: listener.prompt,
    history: args.history,
  });

  return { automation, listener, reply, usedAi: true, needsHuman: false };
}

export async function handleIncomingMessage(payload: {
  igAccountId: string;
  senderId: string;
  text: string;
  mid: string;
}): Promise<void> {
  const integration = await db.integration.findUnique({ where: { instagramId: payload.igAccountId } });
  if (!integration || !integration.token || !integration.instagramId) {
    console.warn("[automation] no integration for igAccountId", payload.igAccountId);
    return;
  }

  const userId = integration.userId;

  const conversation = await db.conversation.upsert({
    where: { userId_instagramScopedId: { userId, instagramScopedId: payload.senderId } },
    create: { userId, instagramScopedId: payload.senderId },
    update: { lastMessageAt: new Date() },
  });

  const existingMessage = await db.message.findUnique({ where: { instagramMessageId: payload.mid } });
  if (existingMessage) return;

  await db.message.create({
    data: {
      conversationId: conversation.id,
      sender: "CUSTOMER",
      content: payload.text,
      instagramMessageId: payload.mid,
    },
  });

  refreshLongLivedTokenIfNeeded(integration).then(async (refreshed) => {
    if (refreshed) {
      await db.integration.update({
        where: { id: integration.id },
        data: { token: refreshed.accessToken, expiresAt: refreshed.expiresAt },
      });
    }
  }).catch((error) => console.error("Instagram token refresh failed", error));

  const history = await db.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
  });

  const resolved = await resolveReply({
    userId,
    text: payload.text,
    customerId: payload.senderId,
    history: history.reverse().map((m) => ({ sender: m.sender, content: m.content })),
  });
  if (!resolved) return;

  if (resolved.needsHuman) {
    await db.conversation.update({ where: { id: conversation.id }, data: { status: "NEEDS_HUMAN" } });
  }

  await sendDirectMessage(integration.instagramId, integration.token, payload.senderId, resolved.reply);

  await db.message.create({
    data: { conversationId: conversation.id, sender: "BOT", content: resolved.reply },
  });

  await db.listener.update({ where: { id: resolved.listener.id }, data: { dmCount: { increment: 1 } } });

  if (resolved.usedAi) await incrementAiReplyUsage(userId);
}

export async function handleIncomingComment(payload: {
  igAccountId: string;
  commenterId: string;
  text: string;
  commentId: string;
  mediaId?: string;
}): Promise<void> {
  const integration = await db.integration.findUnique({ where: { instagramId: payload.igAccountId } });
  if (!integration || !integration.token || !integration.instagramId) {
    console.warn("[automation] comment: no integration for igAccountId", { igAccountId: payload.igAccountId });
    return;
  }

  const automations = await db.automation.findMany({
    where: { userId: integration.userId, active: true },
    include: { keywords: true, listener: true, posts: true },
  });

  // An automation with targeted posts only fires on those posts. An automation
  // with no posts targets every post. Without a mediaId we can't verify a post
  // match, so restricted automations are skipped.
  const postFiltered = automations.filter(
    (a) => a.posts.length === 0 || (payload.mediaId !== undefined && a.posts.some((p) => p.postid === payload.mediaId))
  );

  const automation = matchAutomation(postFiltered, payload.text);
  if (!automation?.listener?.commentReply) {
    console.warn("[automation] comment: no match or no commentReply", {
      igAccountId: payload.igAccountId,
      text: payload.text,
      mediaId: payload.mediaId,
      activeAutomations: postFiltered.map((a) => ({ name: a.name, keywords: a.keywords.map((k) => k.word), postCount: a.posts.length })),
    });
    return;
  }

  await sendDirectMessage(integration.instagramId, integration.token, payload.commenterId, automation.listener.commentReply);
  await db.listener.update({ where: { id: automation.listener.id }, data: { commentCount: { increment: 1 } } });
}

export interface TestMessageResult {
  matchedAutomationName: string | null;
  reply: string | null;
  usedAi: boolean;
  needsHuman: boolean;
}

/**
 * Runs a message through the same keyword-matching and AI-reply logic as a real
 * Instagram DM, but never touches Instagram and never writes Conversation/Message
 * rows — for testing automations before Instagram is connected.
 */
export async function simulateIncomingMessage(args: {
  userId: string;
  text: string;
  history: { sender: MESSAGE_SENDER; content: string }[];
}): Promise<TestMessageResult> {
  const resolved = await resolveReply({
    userId: args.userId,
    text: args.text,
    customerId: "test-console",
    history: args.history,
  });

  if (!resolved) {
    return { matchedAutomationName: null, reply: null, usedAi: false, needsHuman: false };
  }

  if (resolved.usedAi) await incrementAiReplyUsage(args.userId);

  return {
    matchedAutomationName: resolved.automation.name,
    reply: resolved.reply,
    usedAi: resolved.usedAi,
    needsHuman: resolved.needsHuman,
  };
}
