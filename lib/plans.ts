export type PlanId = "FREE" | "CREATOR" | "BUSINESS";

export interface PlanLimits {
  id: PlanId;
  name: string;
  priceMonthlyUsd: number;
  stripePriceEnvKey?: "STRIPE_PRICE_CREATOR" | "STRIPE_PRICE_BUSINESS";
  automationsLimit: number;
  aiRepliesPerMonth: number;
  catalogItemsLimit: number;
  features: string[];
}

export const PLANS: Record<PlanId, PlanLimits> = {
  FREE: {
    id: "FREE",
    name: "Free",
    priceMonthlyUsd: 0,
    automationsLimit: 1,
    aiRepliesPerMonth: 50,
    catalogItemsLimit: 10,
    features: [
      "1 DM automation",
      "50 AI replies / month",
      "10 catalog items",
      "Manual catalog & CSV import",
    ],
  },
  CREATOR: {
    id: "CREATOR",
    name: "Creator",
    priceMonthlyUsd: 19,
    stripePriceEnvKey: "STRIPE_PRICE_CREATOR",
    automationsLimit: 5,
    aiRepliesPerMonth: 1000,
    catalogItemsLimit: 200,
    features: [
      "5 DM automations",
      "1,000 AI replies / month",
      "200 catalog items",
      "Shopify & Meta catalog sync",
      "AI order-taking in DMs",
      "Conversation inbox",
    ],
  },
  BUSINESS: {
    id: "BUSINESS",
    name: "Business",
    priceMonthlyUsd: 49,
    stripePriceEnvKey: "STRIPE_PRICE_BUSINESS",
    automationsLimit: -1,
    aiRepliesPerMonth: 10000,
    catalogItemsLimit: -1,
    features: [
      "Unlimited automations",
      "10,000 AI replies / month",
      "Unlimited catalog items",
      "Shopify & Meta catalog sync",
      "AI order-taking in DMs",
      "Priority order management",
    ],
  },
};

export function getPlanLimits(plan: PlanId): PlanLimits {
  return PLANS[plan];
}

export function getPlanByStripePriceId(priceId: string): PlanId | null {
  for (const plan of Object.values(PLANS)) {
    if (plan.stripePriceEnvKey && process.env[plan.stripePriceEnvKey] === priceId) {
      return plan.id;
    }
  }
  return null;
}
