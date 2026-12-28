import { test } from "node:test";
import assert from "node:assert/strict";
import { openedDateProblem } from "./opened-date.ts";

const today = "2026-12-18";

test("today and past dates back to 1950 are fine", () => {
  assert.equal(openedDateProblem(today, today), null);
  assert.equal(openedDateProblem("2019-03-04", today), null);
  assert.equal(openedDateProblem("1950-01-01", today), null);
});

test("a date after today is in the future", () => {
  assert.equal(openedDateProblem("2026-12-19", today), "future");
  assert.equal(openedDateProblem("2030-01-01", today), "future");
});

test("a date before 1950 is too early", () => {
  assert.equal(openedDateProblem("1949-12-31", today), "early");
  assert.equal(openedDateProblem("0030-05-20", today), "early");
});
