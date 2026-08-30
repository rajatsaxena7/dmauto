import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/user";
import { db } from "@/lib/prisma";
import {
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  getInstagramAccount,
  subscribeToWebhooks,
} from "@/lib/instagram";

const STATE_COOKIE = "ig_oauth_state";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", req.url));

  const integrationsUrl = new URL(`/dashboard/${user.clerkId}/integrations`, req.url);

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(STATE_COOKIE)?.value;

  const fail = (reason: string) => {
    const url = new URL(integrationsUrl);
    url.searchParams.set("status", "error");
    url.searchParams.set("reason", reason);
    const response = NextResponse.redirect(url);
    response.cookies.delete(STATE_COOKIE);
    return response;
  };

  if (!code || !state || !expectedState || state !== expectedState) {
    return fail("invalid_state");
  }

  try {
    const { accessToken: shortLivedToken } = await exchangeCodeForToken(code);
    const { accessToken: userToken, expiresIn } = await exchangeForLongLivedToken(shortLivedToken);
    const { userId: instagramId } = await getInstagramAccount(userToken);
    await subscribeToWebhooks(userToken);

    await db.integration.upsert({
      where: { userId_name: { userId: user.id, name: "INSTAGRAM" } },
      create: {
        userId: user.id,
        name: "INSTAGRAM",
        token: userToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        instagramId,
      },
      update: {
        token: userToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        instagramId,
      },
    });

    const url = new URL(integrationsUrl);
    url.searchParams.set("status", "connected");
    const response = NextResponse.redirect(url);
    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch (error) {
    console.error("Instagram OAuth callback failed", error);
    return fail("exchange_failed");
  }
}
