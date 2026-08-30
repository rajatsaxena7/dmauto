import "server-only";
import { db } from "@/lib/prisma";
import { getPlanLimits } from "@/lib/plans";

const FREE_CYCLE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Paid plans have their usage cycle reset by the Stripe `invoice.paid` webhook
 * (accurate to the real billing period). This is only a safety net for FREE
 * plans, which have no billing cycle to hook into — reset lazily on read.
 */
export async function ensureUsageCycle(userId: string): Promise<void> {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!subscription || subscription.plan !== "FREE") return;

  const cycleAgeMs = Date.now() - subscription.aiReplyCycleStart.getTime();
  if (cycleAgeMs < FREE_CYCLE_MS) return;

  await db.subscription.update({
    where: { userId },
    data: { aiReplyCount: 0, aiReplyCycleStart: new Date() },
  });
}

export async function canSendAiReply(userId: string): Promise<{ allowed: boolean; remaining: number }> {
  await ensureUsageCycle(userId);
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!subscription) return { allowed: false, remaining: 0 };

  const limit = getPlanLimits(subscription.plan).aiRepliesPerMonth;
  if (limit === -1) return { allowed: true, remaining: -1 };

  const remaining = limit - subscription.aiReplyCount;
  return { allowed: remaining > 0, remaining: Math.max(remaining, 0) };
}

export async function incrementAiReplyUsage(userId: string): Promise<void> {
  await db.subscription.update({
    where: { userId },
    data: { aiReplyCount: { increment: 1 } },
  });
}

export async function checkAutomationLimit(userId: string): Promise<boolean> {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!subscription) return false;

  const limit = getPlanLimits(subscription.plan).automationsLimit;
  if (limit === -1) return true;

  const count = await db.automation.count({ where: { userId } });
  return count < limit;
}

export async function checkCatalogLimit(userId: string): Promise<boolean> {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!subscription) return false;

  const limit = getPlanLimits(subscription.plan).catalogItemsLimit;
  if (limit === -1) return true;

  const count = await db.product.count({ where: { userId } });
  return count < limit;
}
