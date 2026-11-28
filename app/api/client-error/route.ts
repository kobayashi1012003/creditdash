import type { NextRequest } from "next/server";
import { readBodyLimited } from "@/lib/read-body";

/**
 * Where a page that crashed in someone's browser reports it, so the owner
 * can see it in Workers Logs instead of it vanishing in their console.
 * No third-party error service (no running cost, no extra script, no CSP
 * origin), and nothing that identifies the person: the error's message and
 * digest, the page path and the live commit.
 *
 * Same-origin only, small, and never trusted: every field is clipped and
 * logged as text. A browser always sends Origin on this POST, so a request
 * without one is a script, not a page, and is dropped (SEC-07). The body
 * is read only up to its limit (SEC-09). It always answers 204, so it cannot be used to probe
 * anything.
 */

const MAX_BODY = 4 * 1024;

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response(null, { status: 204 });
  }
  const text = await readBodyLimited(request, MAX_BODY);
  if (text === null) return new Response(null, { status: 204 });

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    // A malformed report is still worth a line.
  }

  console.error(
    "client-error",
    JSON.stringify({
      message: clip(body.message, 300),
      digest: clip(body.digest, 64),
      path: clip(body.path, 200),
      sha: process.env.NEXT_PUBLIC_BUILD_SHA ?? null,
    }),
  );
  return new Response(null, { status: 204 });
}
