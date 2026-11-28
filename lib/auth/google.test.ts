import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  authUrl,
  codeChallenge,
  decodeFlow,
  encodeFlow,
  hashedNonce,
  newFlow,
  sameString,
} from "./google.ts";

describe("the flow cookie", () => {
  test("round-trips", () => {
    const f = newFlow();
    assert.deepEqual(decodeFlow(encodeFlow(f)), f);
  });
  test("refuses anything malformed", () => {
    for (const bad of [undefined, "", "a.b", "a.b.c", "x".repeat(30) + ".y.z", "a b.c.d"]) {
      assert.equal(decodeFlow(bad), null, String(bad));
    }
  });
  test("each flow is new", () => {
    const a = newFlow();
    const b = newFlow();
    assert.notEqual(a.state, b.state);
    assert.notEqual(a.nonce, b.nonce);
  });
});

describe("hashes", () => {
  test("the nonce is SHA-256 hex, as Supabase compares it", async () => {
    // SHA-256 of "abc".
    assert.equal(
      await hashedNonce("abc"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
  test("the PKCE challenge is base64url SHA-256, unpadded (RFC 7636 S256)", async () => {
    const verifier = newFlow().verifier;
    assert.equal(
      await codeChallenge(verifier),
      createHash("sha256").update(verifier).digest("base64url"),
    );
  });
});

describe("authUrl", () => {
  test("asks for an ID token back at our own address, with every check", async () => {
    const flow = newFlow();
    const url = new URL(await authUrl("client.apps.googleusercontent.com", "https://creditdash.co/auth/google", flow));
    const p = url.searchParams;
    assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
    assert.equal(p.get("redirect_uri"), "https://creditdash.co/auth/google");
    assert.equal(p.get("response_type"), "code");
    assert.equal(p.get("scope"), "openid email profile");
    assert.equal(p.get("state"), flow.state);
    assert.equal(p.get("nonce"), await hashedNonce(flow.nonce));
    assert.equal(p.get("code_challenge"), await codeChallenge(flow.verifier));
    assert.equal(p.get("code_challenge_method"), "S256");
    // The raw nonce and the verifier never leave this site.
    assert.ok(!url.href.includes(flow.nonce));
    assert.ok(!url.href.includes(flow.verifier));
  });
});

test("sameString", () => {
  assert.equal(sameString("abc", "abc"), true);
  assert.equal(sameString("abc", "abd"), false);
  assert.equal(sameString("abc", "ab"), false);
});
