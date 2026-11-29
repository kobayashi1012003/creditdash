import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { decodeFlow, FLOW_COOKIE, GOOGLE_TOKEN_URL, sameString } from "@/lib/auth/google";

/**
 * Where Google returns after someone picks an account (an Authorized
 * redirect URI on the Google OAuth client, for every host the app runs on).
 * Checks the state against this browser's flow cookie, swaps the code for
 * an ID token with the client secret and PKCE verifier, then signs in to
 * Supabase with it, which sets the session cookie. See lib/auth/google.ts.
 *
 * GOOGLE_CLIENT_SECRET is a runtime Secret on the Worker, never
 * NEXT_PUBLIC_, never in the repo or chat.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (reason: string) => {
    const res = NextResponse.redirect(`${origin}/signin?error=${encodeURIComponent(reason)}`);
    res.cookies.delete({ name: FLOW_COOKIE, path: "/auth/google" });
    return res;
  };

  // Cancelled at Google, or Google refused: it says so in `error`.
  const googleError = searchParams.get("error");
  if (googleError) return fail(googleError);

  const cookieStore = await cookies();
  const flow = decodeFlow(cookieStore.get(FLOW_COOKIE)?.value);
  const state = searchParams.get("state") ?? "";
  const code = searchParams.get("code");
  // No flow cookie usually means ten minutes passed, or sign-in began in a
  // different browser; a wrong state means this is not this browser's sign-in.
  if (!flow || !code || !sameString(state, flow.state)) return fail("google_expired");

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!clientId || !secret || !url || !key) return fail("not_configured");

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: secret,
      redirect_uri: `${origin}/auth/google`,
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
  });
  const tokens = (await tokenRes.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!tokenRes.ok || !tokens.id_token) {
    // Google's reason goes to Workers Logs, never to the page.
    console.error("google token", tokenRes.status, tokens.error);
    return fail("google_failed");
  }

  const supabase = createServerClient(url, key, {
    cookieOptions: { secure: request.nextUrl.protocol === "https:" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
      },
    },
  });
  const { error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: tokens.id_token,
    nonce: flow.nonce,
  });
  if (error) {
    console.error("google id token", error.status, error.message);
    return fail("google_failed");
  }

  cookieStore.delete({ name: FLOW_COOKIE, path: "/auth/google" });
  return NextResponse.redirect(`${origin}/wallet`);
}
