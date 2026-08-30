import "server-only";
import Stripe from "stripe";
import { db } from "@/lib/prisma";
import { PLANS } from "@/lib/plans";
import type { SUBSCRIPTION_STATUS } from "@/lib/generated/prisma/enums";

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!stripeClient) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not set");
    stripeClient = new Stripe(secretKey);
  }
  return stripeClient;
}

function getPriceId(plan: "CREATOR" | "BUSINESS"): string {
  const envKey = PLANS[plan].stripePriceEnvKey!;
  const priceId = process.env[envKey];
  if (!priceId) throw new Error(`${envKey} is not set`);
  return priceId;
}

async function getOrCreateStripeCustomerId(userId: string): Promise<string> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: { Subscription: true },
  });

  if (user.Subscription?.customerId) return user.Subscription.customerId;

  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    email: user.email,
    metadata: { userId },
  });

  await db.subscription.upsert({
    where: { userId },
    create: { userId, customerId: customer.id },
    update: { customerId: customer.id },
  });

  return customer.id;
}

export async function createCheckoutSession(args: {
  userId: string;
  plan: "CREATOR" | "BUSINESS";
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string }> {
  const stripe = getStripeClient();
  const customerId = await getOrCreateStripeCustomerId(args.userId);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: getPriceId(args.plan), quantity: 1 }],
    success_url: args.successUrl,
    cancel_url: args.cancelUrl,
    client_reference_id: args.userId,
    metadata: { userId: args.userId, plan: args.plan },
    subscription_data: { metadata: { userId: args.userId, plan: args.plan } },
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return { url: session.url };
}

export async function createBillingPortalSession(args: {
  customerId: string;
  returnUrl: string;
}): Promise<{ url: string }> {
  const stripe = getStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: args.customerId,
    return_url: args.returnUrl,
  });
  return { url: session.url };
}

export function constructWebhookEvent(rawBody: string | Buffer, signature: string): Stripe.Event {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return getStripeClient().webhooks.constructEvent(rawBody, signature, webhookSecret);
}

export function mapStripeStatus(status: Stripe.Subscription.Status): SUBSCRIPTION_STATUS {
  const map: Record<Stripe.Subscription.Status, SUBSCRIPTION_STATUS> = {
    active: "ACTIVE",
    trialing: "TRIALING",
    past_due: "PAST_DUE",
    canceled: "CANCELED",
    incomplete: "INCOMPLETE",
    incomplete_expired: "CANCELED",
    unpaid: "UNPAID",
    paused: "CANCELED",
  };
  return map[status];
}
