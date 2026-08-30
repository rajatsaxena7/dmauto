import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { verifyShopifyWebhookHmac } from "@/lib/shopify";

/**
 * Shopify requires every app with API access to expose these three mandatory
 * GDPR compliance webhooks (configured once as static URLs in the Partner
 * Dashboard app setup, not subscribed per-shop):
 *
 *   - customers/data_request — a shop's customer asked for their data
 *   - customers/redact       — a shop's customer asked to be forgotten
 *   - shop/redact            — 48h after uninstall, erase the shop's data
 *
 * This app never syncs Shopify customer records (only the merchant's own
 * product catalog), so there's no customer PII to return or delete for the
 * first two. shop/redact deactivates any products still tagged to that store
 * and removes the Integration row, same as an app/uninstalled webhook.
 */
export async function POST(req: NextRequest) {
  const topic = req.headers.get("x-shopify-topic");
  const hmacHeader = req.headers.get("x-shopify-hmac-sha256");
  const rawBody = await req.text();

  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (apiSecret && !verifyShopifyWebhookHmac(rawBody, hmacHeader, [apiSecret])) {
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });
  }

  if (topic === "shop/redact") {
    let payload: { shop_domain?: string };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    if (payload.shop_domain) {
      const integration = await db.integration.findUnique({ where: { shopDomain: payload.shop_domain } });
      if (integration) {
        await db.product.updateMany({
          where: { userId: integration.userId, source: "SHOPIFY" },
          data: { active: false, inStock: false },
        });
        await db.integration.delete({ where: { id: integration.id } });
      }
    }
  }

  // customers/data_request and customers/redact: no Shopify customer data is
  // ever stored by this app, so there is nothing to return or erase.
  return NextResponse.json({ ok: true });
}
