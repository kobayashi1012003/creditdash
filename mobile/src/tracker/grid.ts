/** Where each box sits, and which one a point is on. Pure, so it is tested. */

export const GAP = 6;
export const BOX = 44;
export const CAPTION = 18;
export const ROW_GAP = 10;
const PITCH = BOX + CAPTION + ROW_GAP;

/** The box under a point in the grid; a point in a gap or just outside goes to the nearest. */
export function boxAt(x: number, y: number, { columns, count, width }: { columns: number; count: number; width: number }): number {
  const column = Math.floor((x + GAP / 2) / ((width + GAP) / columns));
  const row = Math.floor((y + ROW_GAP / 2) / PITCH);
  const lastRow = Math.ceil(count / columns) - 1;
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
  return Math.min(count - 1, clamp(row, lastRow) * columns + clamp(column, columns - 1));
}

/**
 * The boxes in rows. Rows are drawn one by one rather than wrapped: on some
 * widths rounding made six boxes a hair wider than the screen, June wrapped,
 * and every box after it ticked its neighbour.
 */
export function inRows<T>(items: T[], columns: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / columns) }, (_, r) => items.slice(r * columns, (r + 1) * columns));
}
