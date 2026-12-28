/** A double-click's second press lands within this long of the first. */
const WINDOW_MS = 500;

/**
 * Call from a button that replaces the screen it is on ("Add 3 cards").
 * Someone who double-clicks it lands the second press on whatever took its
 * place, selecting a word there or opening a card. This drops that second
 * press: `detail` counts clicks in the same spot, so an ordinary click
 * somewhere else is never lost, nor a key press (`detail` 0).
 */
export function ignoreSecondClick() {
  const drop = (e: MouseEvent) => {
    if (e.detail < 2) return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener("mousedown", drop, true);
  window.addEventListener("click", drop, true);
  window.setTimeout(() => {
    window.removeEventListener("mousedown", drop, true);
    window.removeEventListener("click", drop, true);
  }, WINDOW_MS);
}
