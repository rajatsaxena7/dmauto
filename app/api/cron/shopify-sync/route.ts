import { NextRequest, NextResponse } from "next/server";
import { syncAllShopifyIntegrations } from "@/lib/shopify";

export const maxDuration = 300;

/**
 * Scheduled full re-sync of every connected Shopify store — the safety net
 * behind the real-time product webhooks. Wire it to Vercel Cron (see
 * vercel.json) or any scheduler that can send the Authorization header.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncAllShopifyIntegrations();
  if (result.errors.length) {
    console.error("Shopify cron sync completed with errors", result.errors);
  }

  return NextResponse.json(result);
}
