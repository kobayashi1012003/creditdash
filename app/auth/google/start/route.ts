import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { authUrl, encodeFlow, FLOW_COOKIE, FLOW_MAX_AGE, newFlow } from "@/lib/auth/google";

/**
 * Starts Google sign-in. Sets the flow cookie (state, nonce, PKCE verifier;
 * httpOnly, this browser only) and sends the browser to Google, which
 * returns to /auth/google on this same site (see lib/auth/google.ts).
 *
 * Without GOOGLE_CLIENT_SECRET (a build that has not set it up), falls back
 * to Supabase's own Google flow, which returns through /auth/callback, so
 * Google sign-in keeps working either way.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;

  if (clientId && secret) {
    const flow = newFlow();
    const res = NextResponse.redirect(await authUrl(clientId, `${origin}/auth/google`, flow));
    res.cookies.set(FLOW_COOKIE, encodeFlow(flow), {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      // Lax, so the cookie comes back on Google's top-level redirect.
      sameSite: "lax",
      path: "/auth/google",
      maxAge: FLOW_MAX_AGE,
    });
    return res;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.redirect(`${origin}/signin?error=not_configured`);

  const cookieStore = await cookies();
  const supabase = createServerClient(url, key, {
    cookieOptions: { secure: request.nextUrl.protocol === "https:" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
      },
    },
  });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) return NextResponse.redirect(`${origin}/signin?error=google_failed`);
  return NextResponse.redirect(data.url);
}
