import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSettings, DEFAULT_SETTINGS } from "./settings.ts";

test("nothing stored, or something unreadable, is the defaults", () => {
  for (const raw of [null, "", "{", "null", "3", '{"on":"yes","hour":99,"minute":1.5,"muted":"csr"}']) {
    assert.deepEqual(cleanSettings(raw), DEFAULT_SETTINGS);
  }
});

test("good settings come back as they were, without stray entries", () => {
  assert.deepEqual(cleanSettings('{"on":false,"hour":0,"minute":45,"muted":["csr",4]}'), { on: false, hour: 0, minute: 45, muted: ["csr"] });
});
