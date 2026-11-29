import { test } from "node:test";
import assert from "node:assert/strict";
import { prepare, queryTerms, search, type SearchEntry } from "./search.ts";

const ENTRIES: SearchEntry[] = [
  { id: "card:gold", kind: "card", group: "cards", title: "Gold", subtitle: "American Express, $325 a year", href: "/cards/amex-gold", keywords: "American Express amex Membership Rewards credit card" },
  { id: "card:biz-gold", kind: "card", group: "cards", title: "Business Gold", subtitle: "American Express", href: "/cards/x", keywords: "American Express" },
  { id: "card:csr", kind: "card", group: "cards", title: "Sapphire Reserve", subtitle: "Chase", href: "/cards/csr", keywords: "Chase" },
  { id: "page:billing", kind: "page", group: "pages", title: "Manage billing", subtitle: "Settings, Plan", href: "/settings#plan", keywords: "billing invoices cancel subscription" },
  { id: "help:autofill-hidden", kind: "help", group: "autofill", title: "What happens if I auto-fill a credit and then hide it?", href: "/faq#autofill-hidden", keywords: "hide hidden visible list remove from list", body: "Hiding a credit switches its auto-fill off." },
  { id: "help:autofill-new-year", kind: "help", group: "autofill", title: "Does auto-fill continue after December into January?", href: "/faq#autofill-new-year", keywords: "january new year december", body: "Yes. Auto-fill works period by period." },
  { id: "help:autofill-partial", kind: "help", group: "autofill", title: "Can auto-fill record a partial amount?", href: "/faq#autofill-partial", keywords: "partial half amount less", body: "No. Auto-fill always marks a period as used in full." },
  { id: "help:partial", kind: "help", group: "tracker", title: "I only used part of a credit. Can I record that?", href: "/faq#partial", keywords: "partial half amount", body: "Press the pencil." },
];

const INDEX = prepare(ENTRIES);
const top = (q: string) => search(INDEX, q)[0]?.entry.id;

test("shorthand finds the card", () => {
  assert.equal(top("amex gold"), "card:gold");
  assert.equal(top("csr"), "card:csr");
});

test("an exact card name leads a longer one", () => {
  const ids = search(INDEX, "gold").map((h) => h.entry.id);
  assert.deepEqual(ids.slice(0, 2), ["card:gold", "card:biz-gold"]);
});

test("partial words and one typo still match", () => {
  assert.equal(top("sapph"), "card:csr");
  assert.equal(top("billng"), "page:billing");
});

test("auto-fill, autofill and auto fill are the same", () => {
  for (const q of ["autofill january", "auto-fill january", "auto fill january"]) {
    assert.equal(top(q), "help:autofill-new-year", q);
  }
});

test("a whole question finds its answer", () => {
  assert.equal(
    top("what happens if i auto fill a tracker but then remove it from my visible list?"),
    "help:autofill-hidden",
  );
  assert.equal(top("can i do autofill for a partial amount"), "help:autofill-partial");
  assert.equal(top("i only used part of a credit"), "help:partial");
});

test("filler words are dropped, but a lone word is kept", () => {
  assert.deepEqual(queryTerms("how do I cancel"), ["cancel"]);
  assert.deepEqual(queryTerms("what"), ["what"]);
});

test("short queries need every word", () => {
  assert.equal(search(INDEX, "gold billing").length, 0);
});

test("an empty query finds nothing", () => {
  assert.deepEqual(search(INDEX, "   "), []);
});
