/**
 * Reads a request body as text, but stops as soon as it passes `maxBytes`
 * and returns null (security review SEC-09). Checking Content-Length alone
 * is not enough: a chunked request has none, and `request.text()` would
 * read the whole thing first, spending the Worker's 10ms of CPU on it.
 *
 * No imports, so `node --test` runs its tests directly.
 */
export async function readBodyLimited(request: Request, maxBytes: number): Promise<string | null> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes) return null;
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  // Stripe signs the exact bytes, and they are UTF-8.
  return new TextDecoder().decode(bytes);
}
