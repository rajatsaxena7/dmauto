"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import { checkCatalogLimit } from "@/lib/usage";
import { parseProductCsv } from "@/lib/csv";
import {
  normalizeShopDomain,
  verifyShopifyConnection,
  syncCatalogFromShopify,
  registerShopifyWebhooks,
  unregisterShopifyWebhooks,
} from "@/lib/shopify";
import { getPlanLimits } from "@/lib/plans";

const productSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().or(z.literal("")),
  priceDollars: z.coerce.number().min(0),
  currency: z.string().min(3).max(3).default("USD"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  sku: z.string().max(100).optional().or(z.literal("")),
  inStock: z.coerce.boolean().default(true),
  active: z.coerce.boolean().default(true),
});

function parseProductForm(formData: FormData) {
  return productSchema.parse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    priceDollars: formData.get("priceDollars"),
    currency: formData.get("currency") || "USD",
    imageUrl: formData.get("imageUrl") ?? "",
    sku: formData.get("sku") ?? "",
    inStock: formData.get("inStock") === "on",
    active: formData.get("active") === "on",
  });
}

export async function createProduct(slug: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const withinLimit = await checkCatalogLimit(user.id);
  if (!withinLimit) throw new Error("Catalog item limit reached for your plan — upgrade to add more products.");

  const data = parseProductForm(formData);

  await db.product.create({
    data: {
      userId: user.id,
      title: data.title,
      description: data.description || null,
      priceCents: Math.round(data.priceDollars * 100),
      currency: data.currency.toUpperCase(),
      imageUrl: data.imageUrl || null,
      sku: data.sku || null,
      inStock: data.inStock,
      active: data.active,
    },
  });

  revalidatePath(`/dashboard/${slug}/catalog`);
}

export async function updateProduct(slug: string, productId: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const data = parseProductForm(formData);

  await db.product.update({
    where: { id: productId, userId: user.id },
    data: {
      title: data.title,
      description: data.description || null,
      priceCents: Math.round(data.priceDollars * 100),
      currency: data.currency.toUpperCase(),
      imageUrl: data.imageUrl || null,
      sku: data.sku || null,
      inStock: data.inStock,
      active: data.active,
    },
  });

  revalidatePath(`/dashboard/${slug}/catalog`);
  redirect(`/dashboard/${slug}/catalog`);
}

export async function deleteProduct(slug: string, productId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  await db.product.delete({ where: { id: productId, userId: user.id } });
  revalidatePath(`/dashboard/${slug}/catalog`);
}

async function remainingCatalogCapacity(userId: string): Promise<number> {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!subscription) return 0;

  const limit = getPlanLimits(subscription.plan).catalogItemsLimit;
  if (limit === -1) return Number.MAX_SAFE_INTEGER;

  const count = await db.product.count({ where: { userId } });
  return Math.max(limit - count, 0);
}

export async function importCatalogCsv(slug: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    redirect(`/dashboard/${slug}/catalog?import=error&reason=${encodeURIComponent("Choose a CSV file to import.")}`);
  }
  if (file.size > 5 * 1024 * 1024) {
    redirect(`/dashboard/${slug}/catalog?import=error&reason=${encodeURIComponent("CSV file is too large (max 5 MB).")}`);
  }

  const { rows, errors } = parseProductCsv(await file.text());
  if (rows.length === 0) {
    const reason = errors[0] ?? "No valid product rows found in the file.";
    redirect(`/dashboard/${slug}/catalog?import=error&reason=${encodeURIComponent(reason)}`);
  }

  // Rows with a SKU update the existing product with that SKU (re-import
  // friendly); rows without a SKU always create a new product.
  let imported = 0;
  let skippedForLimit = 0;

  for (const row of rows) {
    const existing = row.sku
      ? await db.product.findFirst({ where: { userId: user.id, sku: row.sku, source: "CSV" } })
      : null;

    if (existing) {
      await db.product.update({ where: { id: existing.id }, data: { ...row } });
      imported++;
      continue;
    }

    const capacity = await remainingCatalogCapacity(user.id);
    if (capacity <= 0) {
      skippedForLimit++;
      continue;
    }

    await db.product.create({ data: { userId: user.id, source: "CSV", ...row } });
    imported++;
  }

  revalidatePath(`/dashboard/${slug}/catalog`);

  const params = new URLSearchParams({ import: "success", count: String(imported) });
  if (skippedForLimit > 0) params.set("skipped", String(skippedForLimit));
  if (errors.length > 0) params.set("rowErrors", String(errors.length));
  redirect(`/dashboard/${slug}/catalog?${params.toString()}`);
}

export async function connectShopify(slug: string, formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const domainInput = String(formData.get("shopDomain") ?? "");
  const token = String(formData.get("accessToken") ?? "").trim();
  const apiSecret = String(formData.get("apiSecret") ?? "").trim();

  let errorMessage: string | null = null;
  let webhooksLive = false;
  try {
    if (!token) throw new Error("Enter the Admin API access token from your Shopify custom app.");
    const shopDomain = normalizeShopDomain(domainInput);
    await verifyShopifyConnection(shopDomain, token);

    await db.integration.upsert({
      where: { userId_name: { userId: user.id, name: "SHOPIFY" } },
      create: { userId: user.id, name: "SHOPIFY", token, shopDomain, webhookSecret: apiSecret || null },
      update: { token, shopDomain, webhookSecret: apiSecret || null },
    });

    // Real-time product webhooks are best-effort: registration fails on
    // localhost (Shopify needs a public HTTPS callback) but the connection
    // itself and manual/cron syncs still work.
    try {
      await registerShopifyWebhooks(shopDomain, token);
      webhooksLive = true;
    } catch (error) {
      console.warn("Shopify webhook registration failed", error);
    }
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Could not connect to Shopify.";
  }

  revalidatePath(`/dashboard/${slug}/catalog`);
  if (errorMessage) {
    redirect(`/dashboard/${slug}/catalog?shopify=error&reason=${encodeURIComponent(errorMessage)}`);
  }
  redirect(`/dashboard/${slug}/catalog?shopify=connected&webhooks=${webhooksLive ? "on" : "off"}`);
}

export async function syncShopify(slug: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  let synced = 0;
  let errorMessage: string | null = null;
  try {
    ({ synced } = await syncCatalogFromShopify(user.id));
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Sync failed";
  }

  revalidatePath(`/dashboard/${slug}/catalog`);
  if (errorMessage) {
    redirect(`/dashboard/${slug}/catalog?shopify=error&reason=${encodeURIComponent(errorMessage)}`);
  }
  redirect(`/dashboard/${slug}/catalog?shopify=synced&count=${synced}`);
}

export async function disconnectShopify(slug: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const integration = await db.integration.findUnique({
    where: { userId_name: { userId: user.id, name: "SHOPIFY" } },
  });
  if (integration?.shopDomain) {
    try {
      await unregisterShopifyWebhooks(integration.shopDomain, integration.token);
    } catch (error) {
      console.warn("Shopify webhook cleanup failed", error);
    }
  }

  await db.integration.deleteMany({ where: { userId: user.id, name: "SHOPIFY" } });
  revalidatePath(`/dashboard/${slug}/catalog`);
  redirect(`/dashboard/${slug}/catalog`);
}
