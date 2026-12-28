"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The browser's Supabase client, or null when the project is not configured
 * (a fork, or a build without the env vars). Without it the app runs as the
 * demo user on browser storage, exactly as before Phase 6.
 *
 * Loaded on demand, not imported: the client is about 70 KB, and a
 * signed-out visitor never needs it. Importing it eagerly put it on every
 * page's critical path and cost the Wallet a full second of Largest
 * Contentful Paint on a throttled phone once real card art made the cards
 * the largest paint. The store asks for it only when a session cookie
 * exists; the sign-in buttons ask for it when pressed.
 *
 * The session lives in cookies, not localStorage, so the sign-in callback
 * route on the server can complete the PKCE exchange that this client
 * started. There is deliberately no proxy.ts refreshing it on each request:
 * OpenNext cannot run a Node proxy yet, and nothing here reads the session
 * on the server except that callback. This client refreshes its own token.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_CONFIGURED = Boolean(url && key);

let client: Promise<SupabaseClient | null> | null = null;

export function supabase(): Promise<SupabaseClient | null> {
  if (!SUPABASE_CONFIGURED) return Promise.resolve(null);
  client ??= import("@supabase/ssr").then(({ createBrowserClient }) =>
    createBrowserClient(url!, key!, {
      global: { fetch: timedFetch },
      // The session cookie travels over HTTPS only (security audit SEC-12).
      // It cannot be httpOnly: this client reads it. Plain http is only
      // ever localhost, which keeps working without the flag.
      cookieOptions: { secure: window.location.protocol === "https:" },
    }),
  );
  return client;
}

/** Long enough for a slow phone, short enough that nobody waits on a skeleton. */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * fetch with a deadline. A request that never answers would otherwise leave
 * the app on its loading skeleton for good; timing out lets the store show
 * its "could not be loaded" notice instead. A caller's own signal still
 * cancels it too.
 */
function timedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal =
    init?.signal && "any" in AbortSignal ? AbortSignal.any([init.signal, timeout]) : (init?.signal ?? timeout);
  return fetch(input, { ...init, signal });
}

/*
 * Whether the page is closing. `visibilityState` alone is not enough: a tab
 * being closed gets `pagehide` first and only then counts as hidden. Heard
 * in the capture phase, so it is set before anything that saves on
 * `pagehide`; unset if the page comes back from the back-forward cache.
 */
let closing = false;
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => (closing = true), { capture: true });
  window.addEventListener("pageshow", () => (closing = false), { capture: true });
}

/** The page is closing or out of sight, so a save should not wait on anything. */
export function pageLeaving(): boolean {
  return closing || document.visibilityState === "hidden";
}

/**
 * One write to the database sent this instant, for a page that is closing
 * (a note typed just before closing the tab, P2-07). The client looks up
 * the session under a browser-wide lock before every request, and a closing
 * tab does not live that long; this uses the session token already in hand.
 * `keepalive` lets the request outlive the page. Row Level Security applies
 * exactly as it does to the client's own requests.
 */
export function sendNow(token: string, path: string, init: { method: string; body?: string; prefer?: string }) {
  return fetch(`${url}/rest/v1/${path}`, {
    method: init.method,
    body: init.body,
    keepalive: true,
    headers: {
      apikey: key!,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
  });
}

/**
 * Whether a session cookie is present, checked synchronously and without
 * loading the client. A signed-out visitor, the common case, can then read
 * browser storage on the first frame instead of waiting on a download and a
 * network round trip to learn there is no account. A stale cookie is
 * handled when the session is actually read.
 */
export function hasSessionCookie(): boolean {
  if (!SUPABASE_CONFIGURED || typeof document === "undefined") return false;
  const ref = new URL(url!).hostname.split(".")[0];
  // Large sessions are split into chunks: sb-<ref>-auth-token.0, .1, ...
  return document.cookie
    .split(";")
    .some((c) => c.trim().startsWith(`sb-${ref}-auth-token`));
}

/**
 * The user id inside the session cookie, read synchronously, or null.
 * Only says whose wallet copy this browser may show while the account
 * loads (store.ts); it proves nothing, and every read and write still goes
 * through the real session. Mirrors @supabase/ssr's cookie format: the
 * value, or its `.0`, `.1` chunks, URI-encoded, holding `base64-` and the
 * session JSON in base64url.
 */
export function sessionUserId(): string | null {
  if (!SUPABASE_CONFIGURED || typeof document === "undefined") return null;
  try {
    const name = `sb-${new URL(url!).hostname.split(".")[0]}-auth-token`;
    const jar = new Map(
      document.cookie.split(";").map((c) => {
        const i = c.indexOf("=");
        return [c.slice(0, i).trim(), c.slice(i + 1).trim()] as const;
      }),
    );
    let raw = jar.get(name);
    if (raw === undefined) {
      const parts: string[] = [];
      for (let i = 0; jar.has(`${name}.${i}`); i++) parts.push(jar.get(`${name}.${i}`)!);
      raw = parts.join("");
    }
    let value = decodeURIComponent(raw);
    if (value.startsWith("base64-")) {
      const b64 = value.slice(7).replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "=")), (ch) =>
        ch.charCodeAt(0),
      );
      value = new TextDecoder().decode(bytes);
    }
    const id = JSON.parse(value)?.user?.id;
    return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch {
    return null;
  }
}
