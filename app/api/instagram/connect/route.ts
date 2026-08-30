import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getInstagramOAuthUrl } from "@/lib/instagram";

const STATE_COOKIE = "ig_oauth_state";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.redirect(new URL("/sign-in", req.url));
  }

  const state = crypto.randomBytes(24).toString("hex");
  const response = NextResponse.redirect(getInstagramOAuthUrl(state));

  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 10,
    path: "/",
  });

  return response;
}
