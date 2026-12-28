import { test } from "node:test";
import assert from "node:assert/strict";
import { BOX, boxAt, CAPTION, GAP, inRows, ROW_GAP } from "./grid.ts";

const SHAPES = [[6, 12], [4, 4], [2, 2], [1, 1]];

test("every point on every box finds that box, at every phone width", () => {
  for (let screen = 320; screen <= 460; screen++) {
    for (const [columns, count] of SHAPES) {
      const width = screen - 40;
      const box = (width - GAP * (columns - 1)) / columns;
      for (let i = 0; i < count; i++) {
        const left = (i % columns) * (box + GAP);
        const top = Math.floor(i / columns) * (BOX + CAPTION + ROW_GAP);
        for (const [x, y] of [[0.5, 0.5], [box / 2, 22], [box - 0.5, BOX + CAPTION - 0.5]]) {
          assert.equal(boxAt(left + x, top + y, { columns, count, width }), i, `width ${screen}, box ${i} of ${count}`);
        }
      }
    }
  }
});

test("a finger just off the grid stays on the nearest box", () => {
  const grid = { columns: 6, count: 12, width: 400 };
  assert.equal(boxAt(-20, -20, grid), 0);
  assert.equal(boxAt(500, 20, grid), 5);
  assert.equal(boxAt(500, 500, grid), 11);
});

test("months fall into two rows of six", () => {
  const months = Array.from({ length: 12 }, (_, i) => i);
  assert.deepEqual(inRows(months, 6), [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11]]);
});
