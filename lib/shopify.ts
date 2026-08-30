import "server-only";
import crypto from "crypto";
import { db } from "@/lib/prisma";

const SHOPIFY_API_VERSION = "2025-01";
const OAUTH_SCOPES = "read_products";

/** Accepts "my-shop", "my-shop.myshopify.com", or a full URL and returns "my-shop.myshopify.com". */
export function normalizeShopDomain(input: string): string {
  let domain = input.trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!domain.includes(".")) domain = `${domain}.myshopify.com`;
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) {
    throw new Error(`"${input}" doesn't look like a Shopify store domain (expected something like my-shop.myshopify.com).`);
  }
  return domain;
}

async function shopifyGraphql<T>(shopDomain: string, accessToken: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://${shopDomain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 401 || res.status === 403) {
    const body = await res.text();
    throw new Error(
      `Shopify rejected the access token. Check the Admin API token and its scopes (read_products). Shopify said: ${body.slice(0, 300)}`
    );
  }
  if (!res.ok) {
    throw new Error(`Shopify API error (${res.status}): ${await res.text()}`);
  }

  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) {
    throw new Error(`Shopify API error: ${body.errors.map((e) => e.message).join("; ")}`);
  }
  if (!body.data) throw new Error("Shopify API returned no data.");
  return body.data;
}

export interface ShopInfo {
  name: string;
  currencyCode: string;
}

/** Validates a store domain + Admin API token pair by fetching the shop record. */
export async function verifyShopifyConnection(shopDomain: string, accessToken: string): Promise<ShopInfo> {
  const data = await shopifyGraphql<{ shop: { name: string; currencyCode: string } }>(
    shopDomain,
    accessToken,
    `query { shop { name currencyCode } }`
  );
  return { name: data.shop.name, currencyCode: data.shop.currencyCode };
}

function getOAuthRedirectUri(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return `${appUrl.replace(/\/$/, "")}/callback/shopify`;
}

/**
 * Builds the URL that starts the "Connect with Shopify" one-click flow: the
 * merchant is redirected here, sees a consent screen for their own store,
 * and clicking Install redirects back to our callback with a `code`.
 * Requires SHOPIFY_API_KEY (Client ID from the Partner Dashboard app).
 */
export function getShopifyOAuthUrl(shopDomain: string, state: string): string {
  const apiKey = process.env.SHOPIFY_API_KEY;
  if (!apiKey) throw new Error("SHOPIFY_API_KEY is not set");

  const params = new URLSearchParams({
    client_id: apiKey,
    scope: OAUTH_SCOPES,
    redirect_uri: getOAuthRedirectUri(),
    state,
  });

  return `https://${shopDomain}/admin/oauth/authorize?${params.toString()}`;
}

/** Exchanges the OAuth authorization code for an expiring offline Admin API token. */
export async function exchangeShopifyOAuthCode(
  shopDomain: string,
  code: string
): Promise<{ accessToken: string; scope: string; refreshToken: string | null; expiresIn: number | null }> {
  const apiKey = process.env.SHOPIFY_API_KEY;
  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("SHOPIFY_API_KEY/SHOPIFY_API_SECRET are not set");

  const res = await fetch(`https://${shopDomain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // expiring=1 returns a token with an expires_in and a refresh_token; the
    // default non-expiring shape is now rejected by the Admin API.
    body: JSON.stringify({ client_id: apiKey, client_secret: apiSecret, code, expiring: 1 }),
  });

  if (!res.ok) throw new Error(`Shopify token exchange failed: ${await res.text()}`);

  const data = (await res.json()) as {
    access_token: string;
    scope: string;
    refresh_token?: string;
    expires_in?: number;
  };
  return {
    accessToken: data.access_token,
    scope: data.scope,
    refreshToken: data.refresh_token ?? null,
    expiresIn: data.expires_in ?? null,
  };
}

/**
 * Rotates an expiring offline token with Shopify. The response contains a new
 * access token, a new expires_in, and a NEW refresh token that invalidates the
 * one used to refresh — persist them atomically.
 */
export async function refreshShopifyAccessToken(
  shopDomain: string,
  refreshToken: string
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
  const apiKey = process.env.SHOPIFY_API_KEY;
  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("SHOPIFY_API_KEY/SHOPIFY_API_SECRET are not set");

  const res = await fetch(`https://${shopDomain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: apiKey, client_secret: apiSecret, grant_type: "refresh_token", refresh_token: refreshToken }),
  });

  if (!res.ok) throw new Error(`Shopify token refresh failed: ${await res.text()}`);

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) throw new Error(`Shopify token refresh returned no token: ${await res.text()}`);

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresIn: data.expires_in ?? 3600,
  };
}

const SHOPIFY_REFRESH_THRESHOLD_MS = 24 * 60 * 60 * 1000;

/**
 * Returns a working Admin API token for a store, refreshing and persisting the
 * expiring token (and its rotating refresh token) when it's close to expiry.
 */
async function resolveShopifyToken(integration: {
  id: string;
  shopDomain: string | null;
  token: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}): Promise<string> {
  if (!integration.refreshToken || !integration.expiresAt) return integration.token;
  if (integration.expiresAt.getTime() - Date.now() > SHOPIFY_REFRESH_THRESHOLD_MS) return integration.token;
  if (!integration.shopDomain) return integration.token;

  const refreshed = await refreshShopifyAccessToken(integration.shopDomain, integration.refreshToken);
  await db.integration.update({
    where: { id: integration.id },
    data: {
      token: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: new Date(Date.now() + refreshed.expiresIn * 1000),
    },
  });
  return refreshed.accessToken;
}

/**
 * Verifies the HMAC Shopify attaches to the OAuth callback query string, per
 * https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/authorization-code-grant —
 * remaining params (excluding hmac/signature) sorted alphabetically by key,
 * joined as "key=value" pairs with "&", HMAC-SHA256 hex-digested with the
 * app's client secret.
 */
export function verifyShopifyOAuthCallback(searchParams: URLSearchParams, apiSecret: string): boolean {
  const hmac = searchParams.get("hmac");
  if (!hmac) return false;

  const message = Array.from(searchParams.entries())
    .filter(([key]) => key !== "hmac" && key !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");

  const digest = crypto.createHmac("sha256", apiSecret).update(message).digest("hex");
  const expected = Buffer.from(digest, "utf8");
  const provided = Buffer.from(hmac, "utf8");
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

/**
 * Verifies a Shopify webhook's HMAC against every candidate secret available
 * for this store: stores connected via the manual custom-app method each
 * have their own secret (Integration.webhookSecret); stores connected via
 * the "Connect with Shopify" OAuth flow are all signed with the one app-level
 * SHOPIFY_API_SECRET. Passes if any candidate matches.
 */
export function verifyShopifyWebhookHmac(rawBody: string, hmacHeader: string | null, secrets: (string | null | undefined)[]): boolean {
  if (!hmacHeader) return false;
  const provided = Buffer.from(hmacHeader, "base64");

  return secrets.filter((s): s is string => Boolean(s)).some((secret) => {
    const digest = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest();
    return digest.length === provided.length && crypto.timingSafeEqual(digest, provided);
  });
}

interface ShopifyProductNode {
  id: string;
  title: string;
  description: string;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
  totalInventory: number;
  tracksInventory: boolean;
  featuredMedia: { preview: { image: { url: string } | null } | null } | null;
  variants: { nodes: { price: string; sku: string | null; availableForSale: boolean }[] };
}

interface ProductsPage {
  products: {
    nodes: ShopifyProductNode[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
}

const PRODUCT_FIELDS = `
  id
  title
  description
  status
  totalInventory
  tracksInventory
  featuredMedia { preview { image { url } } }
  variants(first: 1) { nodes { price sku availableForSale } }
`;

const PRODUCTS_QUERY = `
query Products($cursor: String) {
  products(first: 100, after: $cursor) {
    nodes { ${PRODUCT_FIELDS} }
    pageInfo { hasNextPage endCursor }
  }
}`;

const SINGLE_PRODUCT_QUERY = `
query Product($id: ID!) {
  product(id: $id) { ${PRODUCT_FIELDS} }
}`;

async function upsertShopifyProduct(userId: string, currencyCode: string, product: ShopifyProductNode): Promise<void> {
  const variant = product.variants.nodes[0];
  const priceCents = variant ? Math.round(parseFloat(variant.price) * 100) : 0;
  const inStock = product.tracksInventory ? product.totalInventory > 0 : (variant?.availableForSale ?? true);

  const data = {
    title: product.title,
    description: product.description || null,
    priceCents: Number.isFinite(priceCents) ? priceCents : 0,
    currency: currencyCode,
    imageUrl: product.featuredMedia?.preview?.image?.url ?? null,
    sku: variant?.sku || null,
    inStock,
    active: product.status === "ACTIVE",
  };

  await db.product.upsert({
    where: { userId_externalId: { userId, externalId: product.id } },
    create: { userId, source: "SHOPIFY", externalId: product.id, ...data },
    update: data,
  });
}

/**
 * Pulls the full product list (with inventory) from the connected Shopify
 * store and upserts it into the local catalog. Products deleted in Shopify are
 * not deleted here — they simply stop being updated.
 */
export async function syncCatalogFromShopify(userId: string): Promise<{ synced: number }> {
  const integration = await db.integration.findUnique({
    where: { userId_name: { userId, name: "SHOPIFY" } },
  });
  if (!integration?.shopDomain) {
    throw new Error("Connect your Shopify store before syncing.");
  }

  const accessToken = await resolveShopifyToken(integration);
  const { currencyCode } = await verifyShopifyConnection(integration.shopDomain, accessToken);

  let cursor: string | null = null;
  let synced = 0;

  do {
    const page: ProductsPage = await shopifyGraphql<ProductsPage>(
      integration.shopDomain,
      accessToken,
      PRODUCTS_QUERY,
      { cursor }
    );

    for (const product of page.products.nodes) {
      await upsertShopifyProduct(userId, currencyCode, product);
      synced++;
    }

    cursor = page.products.pageInfo.hasNextPage ? page.products.pageInfo.endCursor : null;
  } while (cursor);

  return { synced };
}

/** Re-fetches one product from Shopify (by GraphQL gid) and upserts it locally. */
export async function syncSingleShopifyProduct(userId: string, productGid: string): Promise<void> {
  const integration = await db.integration.findUnique({
    where: { userId_name: { userId, name: "SHOPIFY" } },
  });
  if (!integration?.shopDomain) return;

  const accessToken = await resolveShopifyToken(integration);
  const { currencyCode } = await verifyShopifyConnection(integration.shopDomain, accessToken);
  const data = await shopifyGraphql<{ product: ShopifyProductNode | null }>(
    integration.shopDomain,
    accessToken,
    SINGLE_PRODUCT_QUERY,
    { id: productGid }
  );

  if (data.product) {
    await upsertShopifyProduct(userId, currencyCode, data.product);
  }
}

/** Marks a Shopify-sourced product inactive after a products/delete webhook. */
export async function markShopifyProductDeleted(userId: string, productGid: string): Promise<void> {
  await db.product.updateMany({
    where: { userId, source: "SHOPIFY", externalId: productGid },
    data: { active: false, inStock: false },
  });
}

const WEBHOOK_TOPICS = ["PRODUCTS_CREATE", "PRODUCTS_UPDATE", "PRODUCTS_DELETE", "APP_UNINSTALLED"] as const;

/** Cleans up local state when a merchant uninstalls the app from their Shopify admin. */
export async function handleShopifyAppUninstalled(shopDomain: string): Promise<void> {
  const integration = await db.integration.findUnique({ where: { shopDomain } });
  if (!integration) return;

  await db.product.updateMany({
    where: { userId: integration.userId, source: "SHOPIFY" },
    data: { active: false, inStock: false },
  });
  await db.integration.delete({ where: { id: integration.id } });
}

const WEBHOOK_SUBSCRIPTIONS_QUERY = `
query {
  webhookSubscriptions(first: 50) {
    nodes {
      id
      topic
      endpoint { __typename ... on WebhookHttpEndpoint { callbackUrl } }
    }
  }
}`;

const WEBHOOK_CREATE_MUTATION = `
mutation WebhookCreate($topic: WebhookSubscriptionTopic!, $webhookSubscription: WebhookSubscriptionInput!) {
  webhookSubscriptionCreate(topic: $topic, webhookSubscription: $webhookSubscription) {
    webhookSubscription { id }
    userErrors { field message }
  }
}`;

const WEBHOOK_DELETE_MUTATION = `
mutation WebhookDelete($id: ID!) {
  webhookSubscriptionDelete(id: $id) {
    deletedWebhookSubscriptionId
    userErrors { field message }
  }
}`;

interface WebhookSubscriptionsResult {
  webhookSubscriptions: {
    nodes: {
      id: string;
      topic: string;
      endpoint: { __typename: string; callbackUrl?: string };
    }[];
  };
}

export function shopifyWebhookCallbackUrl(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return `${appUrl.replace(/\/$/, "")}/api/webhooks/shopify`;
}

/**
 * Idempotently subscribes the store to product create/update/delete webhooks
 * pointing at this app, so catalog changes in Shopify show up here without a
 * manual sync. Requires NEXT_PUBLIC_APP_URL to be a public HTTPS URL.
 */
export async function registerShopifyWebhooks(shopDomain: string, accessToken: string): Promise<{ registered: number }> {
  const callbackUrl = shopifyWebhookCallbackUrl();

  const existing = await shopifyGraphql<WebhookSubscriptionsResult>(shopDomain, accessToken, WEBHOOK_SUBSCRIPTIONS_QUERY);
  const alreadySubscribed = new Set(
    existing.webhookSubscriptions.nodes
      .filter((n) => n.endpoint.callbackUrl === callbackUrl)
      .map((n) => n.topic)
  );

  let registered = 0;
  for (const topic of WEBHOOK_TOPICS) {
    if (alreadySubscribed.has(topic)) continue;

    const result = await shopifyGraphql<{
      webhookSubscriptionCreate: { userErrors: { message: string }[] };
    }>(shopDomain, accessToken, WEBHOOK_CREATE_MUTATION, {
      topic,
      webhookSubscription: { callbackUrl, format: "JSON" },
    });

    const errors = result.webhookSubscriptionCreate.userErrors;
    if (errors.length) throw new Error(`Could not subscribe to ${topic}: ${errors.map((e) => e.message).join("; ")}`);
    registered++;
  }

  return { registered };
}

/** Best-effort removal of this app's webhook subscriptions when a store disconnects. */
export async function unregisterShopifyWebhooks(shopDomain: string, accessToken: string): Promise<void> {
  const callbackUrl = shopifyWebhookCallbackUrl();
  const existing = await shopifyGraphql<WebhookSubscriptionsResult>(shopDomain, accessToken, WEBHOOK_SUBSCRIPTIONS_QUERY);

  for (const subscription of existing.webhookSubscriptions.nodes) {
    if (subscription.endpoint.callbackUrl !== callbackUrl) continue;
    await shopifyGraphql(shopDomain, accessToken, WEBHOOK_DELETE_MUTATION, { id: subscription.id });
  }
}

/** Full re-sync of every connected store — used by the scheduled cron job. */
export async function syncAllShopifyIntegrations(): Promise<{
  stores: number;
  synced: number;
  errors: { shopDomain: string; message: string }[];
}> {
  const integrations = await db.integration.findMany({ where: { name: "SHOPIFY" } });

  let synced = 0;
  const errors: { shopDomain: string; message: string }[] = [];

  for (const integration of integrations) {
    try {
      const result = await syncCatalogFromShopify(integration.userId);
      synced += result.synced;
    } catch (error) {
      errors.push({
        shopDomain: integration.shopDomain ?? "unknown",
        message: error instanceof Error ? error.message : "Sync failed",
      });
    }
  }

  return { stores: integrations.length, synced, errors };
}
