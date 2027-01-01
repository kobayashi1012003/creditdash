import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { CARDS } from "./cards.seed.ts";
import { overlapping } from "../lib/proposal-actions.ts";
import { validateProposal, type Proposal } from "../lib/proposals.ts";

/**
 * Strict checks on the real files in data/proposals/: each is valid JSON,
 * sound, still matches its card, and no two open ones change the same field.
 *
 * Run with `npm run test:proposals`. Deliberately outside `npm test`, which
 * runs before every build: a bad proposal must never stop a deploy. /admin
 * shows the same problems instead.
 */

const dir = new URL("./proposals/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
const sound: Proposal[] = [];

for (const file of files) {
  test(file, () => {
    const check = validateProposal(JSON.parse(readFileSync(new URL(file, dir), "utf8")), CARDS, file);
    assert.deepEqual(check.ok ? [] : check.errors, []);
    if (check.ok) sound.push(check.proposal);
  });
}

test("no two open proposals change the same field", () => {
  const clashes = sound
    .filter((p) => overlapping(p, sound).length > 0)
    .map((p) => p.id);
  assert.deepEqual(clashes, []);
});
