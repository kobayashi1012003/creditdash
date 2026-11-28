import { test } from "node:test";
import assert from "node:assert/strict";
import { readBodyLimited } from "./read-body.ts";

/** A request whose body arrives in the given byte chunks, with no Content-Length. */
function chunked(parts: Uint8Array[]): { req: Request; pulls: () => number } {
  let pulled = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (pulled < parts.length) controller.enqueue(parts[pulled++]);
      else controller.close();
    },
  });
  const req = new Request("https://creditdash.co/api/x", { method: "POST", body: stream, duplex: "half" } as RequestInit);
  return { req, pulls: () => pulled };
}

const bytes = (s: string) => new TextEncoder().encode(s);

test("reads a body within the limit exactly", async () => {
  const body = JSON.stringify({ message: "boom", note: "café ✓" });
  assert.equal(await readBodyLimited(new Request("https://x/", { method: "POST", body }), 1024), body);
});

test("refuses a declared length over the limit without reading", async () => {
  const req = new Request("https://x/", { method: "POST", body: "x".repeat(2000) });
  assert.equal(await readBodyLimited(req, 1024), null);
});

test("stops a chunked body once it passes the limit", async () => {
  const { req, pulls } = chunked(Array.from({ length: 100 }, () => bytes("y".repeat(100))));
  assert.equal(await readBodyLimited(req, 1000), null);
  // 11 chunks of 100 bytes pass 1,000; the stream may pull one ahead, but
  // nowhere near all 100.
  assert.ok(pulls() <= 13, `pulled ${pulls()} chunks`);
});

test("joins a chunked body, a character split across chunks intact", async () => {
  const e = bytes("é"); // two bytes
  const { req } = chunked([bytes("caf"), e.slice(0, 1), e.slice(1), bytes(" ok")]);
  assert.equal(await readBodyLimited(req, 1000), "café ok");
});

test("an empty body is an empty string", async () => {
  assert.equal(await readBodyLimited(new Request("https://x/", { method: "POST" }), 10), "");
});
