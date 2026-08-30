import { NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/instagram";
import { handleIncomingMessage, handleIncomingComment } from "@/lib/automation-engine";

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

interface MessagingEvent {
  sender?: { id?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean };
}

interface CommentChange {
  field?: string;
  value?: { id?: string; text?: string; from?: { id?: string }; media?: { id?: string } };
}

interface CommentValue {
  id?: string;
  text?: string;
  from?: { id?: string };
  media?: { id?: string };
}

interface WebhookEntry {
  id?: string;
  messaging?: MessagingEvent[];
  field?: string;
  value?: CommentValue;
  changes?: CommentChange[];
}

export async function POST(req: NextRequest) {
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  const signature = req.headers.get("x-hub-signature-256");
  const rawBody = await req.text();

  if (!appSecret || !verifyWebhookSignature(rawBody, signature, appSecret)) {
    console.error("[webhook] invalid signature", { appSecretSet: !!appSecret, signature: signature?.slice(0, 16) });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: { entry?: WebhookEntry[] };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  for (const entry of payload.entry ?? []) {
    const igAccountId = entry.id;
    console.log("[webhook] entry", { igAccountId, messagingCount: entry.messaging?.length ?? 0, changesCount: entry.changes?.length ?? 0 });
    if (!igAccountId) continue;

    for (const event of entry.messaging ?? []) {
      const senderId = event.sender?.id;
      const text = event.message?.text;
      const mid = event.message?.mid;
      console.log("[webhook] messaging", { senderId, mid, text, isEcho: event.message?.is_echo });
      if (!senderId || !text || !mid || event.message?.is_echo) continue;

      try {
        await handleIncomingMessage({ igAccountId, senderId, text, mid });
      } catch (error) {
        console.error("Failed to handle incoming Instagram message", error);
      }
    }

    // Business Login for Instagram delivers comments at entry.field/entry.value.
    if (entry.field === "comments" && entry.value) {
      const commenterId = entry.value.from?.id;
      const text = entry.value.text;
      const commentId = entry.value.id;
      const mediaId = entry.value.media?.id;
      console.log("[webhook] comment", { commenterId, commentId, text, mediaId });
      if (!commenterId || !text || !commentId) continue;

      try {
        await handleIncomingComment({ igAccountId, commenterId, text, commentId, mediaId });
      } catch (error) {
        console.error("Failed to handle incoming Instagram comment", error);
      }
    }

    for (const change of entry.changes ?? []) {
      if (change.field !== "comments") {
        console.log("[webhook] changes-field", { field: change.field });
        continue;
      }
      const commenterId = change.value?.from?.id;
      const text = change.value?.text;
      const commentId = change.value?.id;
      const mediaId = change.value?.media?.id;
      console.log("[webhook] comment", { commenterId, commentId, text, mediaId });
      if (!commenterId || !text || !commentId) continue;

      try {
        await handleIncomingComment({ igAccountId, commenterId, text, commentId });
      } catch (error) {
        console.error("Failed to handle incoming Instagram comment", error);
      }
    }
  }

  return NextResponse.json({ received: true });
}
