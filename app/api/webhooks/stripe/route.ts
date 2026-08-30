import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/prisma";
import { constructWebhookEvent, mapStripeStatus } from "@/lib/stripe";
import { getPlanByStripePriceId } from "@/lib/plans";

export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(rawBody, signature);
  } catch (error) {
    console.error("Stripe webhook signature verification failed", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id ?? session.metadata?.userId;
      const plan = session.metadata?.plan as "CREATOR" | "BUSINESS" | undefined;
      if (!userId || !plan) break;

      await db.subscription.upsert({
        where: { userId },
        create: {
          userId,
          plan,
          customerId: session.customer as string,
          stripeSubscriptionId: session.subscription as string,
          status: "ACTIVE",
        },
        update: {
          plan,
          customerId: session.customer as string,
          stripeSubscriptionId: session.subscription as string,
          status: "ACTIVE",
        },
      });
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.userId;
      if (!userId) break;

      const priceId = subscription.items.data[0]?.price.id;
      const plan = priceId ? getPlanByStripePriceId(priceId) : null;
      const currentPeriodEnd = subscription.items.data[0]?.current_period_end;

      await db.subscription.updateMany({
        where: { userId },
        data: {
          ...(plan ? { plan } : {}),
          stripePriceId: priceId ?? undefined,
          status: mapStripeStatus(subscription.status),
          currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd * 1000) : undefined,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        },
      });
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.userId;
      if (!userId) break;

      await db.subscription.updateMany({
        where: { userId },
        data: { plan: "FREE", status: "CANCELED", stripeSubscriptionId: null },
      });
      break;
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (!customerId) break;

      await db.subscription.updateMany({
        where: { customerId },
        data: { aiReplyCount: 0, aiReplyCycleStart: new Date(), status: "ACTIVE" },
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (!customerId) break;

      await db.subscription.updateMany({
        where: { customerId },
        data: { status: "PAST_DUE" },
      });
      break;
    }
  }

  return NextResponse.json({ received: true });
}
