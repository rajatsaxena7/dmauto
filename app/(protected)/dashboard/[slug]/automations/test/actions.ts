"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/user";
import { simulateIncomingMessage, type TestMessageResult } from "@/lib/automation-engine";
import type { MESSAGE_SENDER } from "@/lib/generated/prisma/enums";

const historyItemSchema = z.object({
  sender: z.enum(["CUSTOMER", "BOT", "AGENT"]),
  content: z.string(),
});

export async function runTestMessage(
  text: string,
  history: { sender: MESSAGE_SENDER; content: string }[]
): Promise<TestMessageResult> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const parsedText = z.string().min(1).max(2000).parse(text);
  const parsedHistory = z.array(historyItemSchema).max(20).parse(history);

  return simulateIncomingMessage({ userId: user.id, text: parsedText, history: parsedHistory });
}
