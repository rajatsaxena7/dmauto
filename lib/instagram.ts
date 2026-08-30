import "server-only";
import crypto from "crypto";

const GRAPH_API_VERSION = "v25.0";
const GRAPH_HOST = "https://graph.instagram.com";
const GRAPH_API_BASE = `${GRAPH_HOST}/${GRAPH_API_VERSION}`;
const AUTH_API_BASE = "https://api.instagram.com";

const OAUTH_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments",
].join(",");

function getRedirectUri(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return `${appUrl}/callback/instagram`;
}

export function getInstagramOAuthUrl(state: string): string {
  const appId = process.env.INSTAGRAM_APP_ID;
  if (!appId) throw new Error("INSTAGRAM_APP_ID is not set");

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: getRedirectUri(),
    scope: OAUTH_SCOPES,
    response_type: "code",
    state,
  });

  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(
  code: string
): Promise<{ accessToken: string; userId: string }> {
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!appId || !appSecret) throw new Error("INSTAGRAM_APP_ID/INSTAGRAM_APP_SECRET are not set");

  const body = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    grant_type: "authorization_code",
    redirect_uri: getRedirectUri(),
    code,
  });

  const res = await fetch(`${AUTH_API_BASE}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Instagram token exchange failed: ${await res.text()}`);

  const text = await res.text();
  const data = JSON.parse(text) as { access_token?: string };
  if (!data.access_token) throw new Error(`Instagram token exchange failed: ${text}`);

  // Instagram user IDs exceed Number.MAX_SAFE_INTEGER, so JSON.parse would
  // corrupt them. Read the raw digits straight from the response text.
  const userIdMatch = text.match(/"user_id"\s*:\s*"?(\d+)"?/);
  if (!userIdMatch) throw new Error(`Instagram token exchange failed: missing user_id in ${text}`);

  return { accessToken: data.access_token, userId: userIdMatch[1] };
}

export async function exchangeForLongLivedToken(
  shortLivedToken: string
): Promise<{ accessToken: string; expiresIn: number }> {
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!appSecret) throw new Error("INSTAGRAM_APP_SECRET is not set");

  const params = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: appSecret,
    access_token: shortLivedToken,
  });

  const res = await fetch(`${GRAPH_HOST}/access_token?${params.toString()}`);
  if (!res.ok) throw new Error(`Instagram long-lived token exchange failed: ${await res.text()}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  return { accessToken: data.access_token, expiresIn: data.expires_in };
}

export async function refreshAccessToken(
  accessToken: string
): Promise<{ accessToken: string; expiresIn: number }> {
  const params = new URLSearchParams({
    grant_type: "ig_refresh_token",
    access_token: accessToken,
  });

  const res = await fetch(`${GRAPH_HOST}/refresh_access_token?${params.toString()}`);
  if (!res.ok) throw new Error(`Instagram token refresh failed: ${await res.text()}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  return { accessToken: data.access_token, expiresIn: data.expires_in };
}

/**
 * The token-exchange `user_id` is an app-scoped ID, but webhook notifications
 * key on the Instagram professional account ID (the `id` field of each entry).
 * `/me` returns that real account ID via its `user_id` field.
 */
export async function getInstagramAccount(
  accessToken: string
): Promise<{ userId: string; username: string | null }> {
  const params = new URLSearchParams({
    fields: "user_id,username",
    access_token: accessToken,
  });

  const res = await fetch(`${GRAPH_API_BASE}/me?${params.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch Instagram account: ${await res.text()}`);

  const data = (await res.json()) as { user_id?: string | number; username?: string };
  const userId = String(data.user_id ?? "");
  if (!userId) throw new Error(`Instagram account fetch missing user_id: ${await res.text()}`);

  return { userId, username: data.username ?? null };
}

export interface InstagramPost {
  id: string;
  caption: string | null;
  mediaType: "IMAGE" | "VIDEO" | "CAROSEL_ALBUM";
  image: string | null;
}

const MEDIA_TYPE_MAP: Record<string, InstagramPost["mediaType"]> = {
  IMAGE: "IMAGE",
  VIDEO: "VIDEO",
  CAROUSEL_ALBUM: "CAROSEL_ALBUM",
};

/**
 * Fetches the account's most recent media so users can pick which posts a
 * comment automation targets. Fields map to the Graph API /media endpoint.
 */
export async function fetchRecentPosts(
  instagramId: string,
  accessToken: string
): Promise<InstagramPost[]> {
  const params = new URLSearchParams({
    fields: "id,caption,media_type,media_url,thumbnail_url",
    access_token: accessToken,
    limit: "50",
  });

  const res = await fetch(`${GRAPH_API_BASE}/${instagramId}/media?${params.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch Instagram posts: ${await res.text()}`);

  const data = (await res.json()) as {
    data?: {
      id: string;
      caption?: string | null;
      media_type?: string;
      media_url?: string | null;
      thumbnail_url?: string | null;
    }[];
  };

  return (data.data ?? []).map((post) => ({
    id: post.id,
    caption: post.caption ?? null,
    mediaType: MEDIA_TYPE_MAP[post.media_type ?? "IMAGE"] ?? "IMAGE",
    image: post.thumbnail_url ?? post.media_url ?? null,
  }));
}

export async function subscribeToWebhooks(accessToken: string): Promise<void> {
  const params = new URLSearchParams({
    subscribed_fields: "comments,messages",
    access_token: accessToken,
  });

  const res = await fetch(`${GRAPH_API_BASE}/me/subscribed_apps?${params.toString()}`, { method: "POST" });
  if (!res.ok) throw new Error(`Instagram webhook subscription failed: ${await res.text()}`);
}

export async function sendDirectMessage(
  instagramId: string,
  accessToken: string,
  recipientId: string,
  text: string
): Promise<void> {
  const res = await fetch(`${GRAPH_API_BASE}/${instagramId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text },
    }),
  });

  if (!res.ok) throw new Error(`Failed to send Instagram DM: ${await res.text()}`);
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null, appSecret: string): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;

  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const provided = signatureHeader.slice("sha256=".length);

  const expectedBuf = Buffer.from(expected, "hex");
  const providedBuf = Buffer.from(provided, "hex");
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

interface IntegrationTokenRecord {
  token: string;
  expiresAt: Date | null;
}

const REFRESH_THRESHOLD_MS = 3 * 24 * 60 * 60 * 1000;

export async function refreshLongLivedTokenIfNeeded(
  integration: IntegrationTokenRecord
): Promise<{ accessToken: string; expiresAt: Date } | null> {
  if (!integration.expiresAt) return null;
  if (integration.expiresAt.getTime() - Date.now() > REFRESH_THRESHOLD_MS) return null;

  const { accessToken, expiresIn } = await refreshAccessToken(integration.token);
  return { accessToken, expiresAt: new Date(Date.now() + expiresIn * 1000) };
}
