import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/user";
import { createCheckoutSession } from "@/lib/stripe";

const bodySchema = z.object({
  plan: z.enum(["CREATOR", "BUSINESS"]),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;

  try {
    const { url } = await createCheckoutSession({
      userId: user.id,
      plan: parsed.data.plan,
      successUrl: `${appUrl}/dashboard/${user.clerkId}/settings?checkout=success`,
      cancelUrl: `${appUrl}/dashboard/${user.clerkId}/settings?checkout=cancelled`,
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Failed to create checkout session", error);
    return NextResponse.json({ error: "Failed to start checkout" }, { status: 500 });
  }
}
