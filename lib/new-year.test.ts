import assert from "node:assert/strict";
import { test } from "node:test";
import { isNewYearWeek } from "./new-year.ts";

test("the New Year line shows from January 1 to January 7, 2027, and never again", () => {
  for (const day of ["2027-01-01", "2027-01-04", "2027-01-07"]) {
    assert.equal(isNewYearWeek(day), true, day);
  }
  for (const day of ["", "2026-12-31", "2027-01-08", "2027-02-01", "2028-01-01"]) {
    assert.equal(isNewYearWeek(day), false, day || "on the server");
  }
});
