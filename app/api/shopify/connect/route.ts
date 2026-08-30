import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/user";
import { getShopifyOAuthUrl, normalizeShopDomain } from "@/lib/shopify";

const STATE_COOKIE = "shopify_oauth_state";

/**
 * Starts the "Connect with Shopify" one-click flow: the merchant submits
 * their store domain here, we redirect them to a Shopify-hosted consent
 * screen for that exact store, and Shopify redirects back to
 * /callback/shopify with an authorization code.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));

  const catalogUrl = new URL(`/dashboard/${user.clerkId}/catalog`, req.url);

  const shopInput = req.nextUrl.searchParams.get("shop") ?? "";
  let shopDomain: string;
  try {
    shopDomain = normalizeShopDomain(shopInput);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid store domain";
    const url = new URL(catalogUrl);
    url.searchParams.set("shopify", "error");
    url.searchParams.set("reason", message);
    return NextResponse.redirect(url);
  }

  const state = crypto.randomBytes(24).toString("hex");
  const response = NextResponse.redirect(getShopifyOAuthUrl(shopDomain, state));

  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 10,
    path: "/",
  });

  return response;
}
