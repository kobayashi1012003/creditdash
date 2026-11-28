/**
 * Google sign-in that returns to creditdash.co (owner, 28 November 2026).
 *
 * Supabase's own Google flow sends people back to the Supabase project's
 * address, and Google's screen names that address. Here Google returns to
 * /auth/google on this site instead, the server swaps Google's one-time code
 * for an ID token, and `signInWithIdToken` turns that into the same Supabase
 * account as before. Google's screen then names creditdash.co.
 *
 * Three checks, each against a value only this browser holds (an httpOnly
 * cookie set when sign-in starts):
 * - `state` stops someone else's sign-in being finished in this browser.
 * - PKCE (`code_verifier`) means a stolen code is useless on its own.
 * - The nonce: Google writes its SHA-256 into the ID token, and Supabase
 *   is given the raw value, so a token cannot be replayed into another
 *   sign-in.
 *
 * Like lib/billing/stripe.ts, no imports, so `node --test` runs the tests.
 */

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** The cookie holding state, nonce and verifier between the two routes. */
export const FLOW_COOKIE = "cd_google_flow";
/** Ten minutes to pick an account. */
export const FLOW_MAX_AGE = 600;

export type Flow = { state: string; nonce: string; verifier: string };

/** A URL-safe random string of `bytes` random bytes. */
export function randomToken(bytes = 32): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return base64url(b);
}

export function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const byte of bytes) s += String.fromCharCode(byte);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** The nonce as Google receives it: SHA-256, hex, which Supabase expects. */
export async function hashedNonce(raw: string): Promise<string> {
  return Array.from(await sha256(raw), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** PKCE S256 challenge for a verifier. */
export async function codeChallenge(verifier: string): Promise<string> {
  return base64url(await sha256(verifier));
}

export function newFlow(): Flow {
  return { state: randomToken(), nonce: randomToken(), verifier: randomToken(48) };
}

export function encodeFlow(f: Flow): string {
  return `${f.state}.${f.nonce}.${f.verifier}`;
}

/** The flow from its cookie, or null for anything malformed. */
export function decodeFlow(value: string | undefined): Flow | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]{20,128}$/.test(p))) return null;
  return { state: parts[0], nonce: parts[1], verifier: parts[2] };
}

/** Where to send the browser to pick a Google account. */
export async function authUrl(clientId: string, redirectUri: string, flow: Flow): Promise<string> {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: await hashedNonce(flow.nonce),
    code_challenge: await codeChallenge(flow.verifier),
    code_challenge_method: "S256",
    // Always offer the account list, so a shared computer does not sign
    // someone in as whoever used Google last.
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params}`;
}

/** Constant-time comparison, for the state check. */
export function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
