import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import {
  normalizeShopDomain,
  verifyShopifyOAuthCallback,
  exchangeShopifyOAuthCode,
  verifyShopifyConnection,
  registerShopifyWebhooks,
} from "@/lib/shopify";

const STATE_COOKIE = "shopify_oauth_state";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));

  const catalogUrl = new URL(`/dashboard/${user.clerkId}/catalog`, req.url);

  const fail = (reason: string) => {
    const url = new URL(catalogUrl);
    url.searchParams.set("shopify", "error");
    url.searchParams.set("reason", reason);
    const response = NextResponse.redirect(url);
    response.cookies.delete(STATE_COOKIE);
    return response;
  };

  const shopParam = req.nextUrl.searchParams.get("shop");
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(STATE_COOKIE)?.value;

  if (!shopParam || !code || !state || !expectedState || state !== expectedState) {
    return fail("The connection request expired or was invalid. Please try again.");
  }

  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (!apiSecret) {
    return fail("Shopify connect isn't configured on this server yet (missing SHOPIFY_API_SECRET).");
  }

  if (!verifyShopifyOAuthCallback(req.nextUrl.searchParams, apiSecret)) {
    return fail("Shopify's response could not be verified. Please try connecting again.");
  }

  let shopDomain: string;
  try {
    shopDomain = normalizeShopDomain(shopParam);
  } catch {
    return fail("Shopify returned an unexpected store domain.");
  }

  try {
    const { accessToken, refreshToken, expiresIn } = await exchangeShopifyOAuthCode(shopDomain, code);
    await verifyShopifyConnection(shopDomain, accessToken);

    await db.integration.upsert({
      where: { userId_name: { userId: user.id, name: "SHOPIFY" } },
      // OAuth-connected stores share this app's SHOPIFY_API_SECRET for
      // webhook verification, so no per-store webhookSecret is needed.
      create: {
        userId: user.id,
        name: "SHOPIFY",
        token: accessToken,
        shopDomain,
        webhookSecret: null,
        refreshToken,
        expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
      },
      update: {
        token: accessToken,
        shopDomain,
        webhookSecret: null,
        refreshToken,
        expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
      },
    });

    let webhooksLive = false;
    try {
      await registerShopifyWebhooks(shopDomain, accessToken);
      webhooksLive = true;
    } catch (error) {
      console.warn("Shopify webhook registration failed", error);
    }

    const url = new URL(catalogUrl);
    url.searchParams.set("shopify", "connected");
    url.searchParams.set("webhooks", webhooksLive ? "on" : "off");
    const response = NextResponse.redirect(url);
    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch (error) {
    console.error("Shopify OAuth callback failed", error);
    return fail(error instanceof Error ? error.message : "Could not connect to Shopify.");
  }
}
