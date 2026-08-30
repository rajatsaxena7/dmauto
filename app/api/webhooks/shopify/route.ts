import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import {
  syncSingleShopifyProduct,
  markShopifyProductDeleted,
  handleShopifyAppUninstalled,
  verifyShopifyWebhookHmac,
} from "@/lib/shopify";

/**
 * Receives products/create, products/update, products/delete, and
 * app/uninstalled webhooks from every connected store (subscribed
 * automatically on connect).
 *
 * The payload is never trusted as product data: create/update triggers a
 * re-fetch of that product from the Admin API with the store's own token, so
 * even an unauthenticated request can at most cause a refresh. The HMAC is
 * checked against every secret this store could have been signed with —
 * stores connected via the manual custom-app method have their own
 * Integration.webhookSecret; stores connected via "Connect with Shopify"
 * OAuth are all signed with the shared SHOPIFY_API_SECRET — and the request
 * is rejected if neither matches (when at least one is configured).
 */
export async function POST(req: NextRequest) {
  const topic = req.headers.get("x-shopify-topic");
  const shopDomain = req.headers.get("x-shopify-shop-domain");
  const hmacHeader = req.headers.get("x-shopify-hmac-sha256");
  const rawBody = await req.text();

  if (!topic || !shopDomain) {
    return NextResponse.json({ error: "Missing Shopify headers" }, { status: 400 });
  }

  const integration = await db.integration.findUnique({ where: { shopDomain } });
  if (!integration) {
    // Unknown store — acknowledge so Shopify stops retrying (e.g. after a disconnect).
    return NextResponse.json({ ok: true });
  }

  const candidateSecrets = [integration.webhookSecret, process.env.SHOPIFY_API_SECRET];
  const hasAnySecret = candidateSecrets.some(Boolean);
  if (hasAnySecret && !verifyShopifyWebhookHmac(rawBody, hmacHeader, candidateSecrets)) {
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });
  }

  if (topic === "app/uninstalled") {
    await handleShopifyAppUninstalled(shopDomain);
    return NextResponse.json({ ok: true });
  }

  let payload: { id?: number | string; admin_graphql_api_id?: string };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const productGid = payload.admin_graphql_api_id ?? (payload.id ? `gid://shopify/Product/${payload.id}` : null);
  if (!productGid) return NextResponse.json({ ok: true });

  try {
    if (topic === "products/delete") {
      await markShopifyProductDeleted(integration.userId, productGid);
    } else if (topic === "products/create" || topic === "products/update") {
      await syncSingleShopifyProduct(integration.userId, productGid);
    }
  } catch (error) {
    // Log but still 200 — Shopify retries aggressively and removes the
    // subscription after repeated failures; the daily cron will catch up.
    console.error(`Shopify webhook ${topic} for ${shopDomain} failed`, error);
  }

  return NextResponse.json({ ok: true });
}
