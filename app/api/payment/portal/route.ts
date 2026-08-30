import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/user";
import { createBillingPortalSession } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!user.Subscription?.customerId) {
    return NextResponse.json(
      { error: "No billing account yet — upgrade to a paid plan first" },
      { status: 400 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;

  try {
    const { url } = await createBillingPortalSession({
      customerId: user.Subscription.customerId,
      returnUrl: `${appUrl}/dashboard/${user.clerkId}/settings`,
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Failed to create billing portal session", error);
    return NextResponse.json({ error: "Failed to open billing portal" }, { status: 500 });
  }
}
