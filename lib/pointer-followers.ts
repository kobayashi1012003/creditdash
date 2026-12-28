/**
 * One pointer listener for every card that glows as the mouse comes near
 * (P2-10). Each card used to listen and measure itself on every frame, and
 * the empty Wallet's catalog shows 61 of them. Here one listener measures
 * once per frame, and only the cards on screen.
 */

export type Follower = {
  /** The pointer, relative to the element, and its distance to the edge (0 on it). */
  move: (x: number, y: number, distance: number) => void;
  /** The pointer left the window, or the element left the screen. */
  leave: () => void;
};

const followers = new Map<Element, Follower>();
const onScreen = new Set<Element>();
let observer: IntersectionObserver | null = null;
let frame = 0;
let last: { x: number; y: number } | null = null;

function measure() {
  frame = 0;
  if (!last) return;
  // Every read first, then every write, so the browser lays out once.
  const rects = [...onScreen].map((el) => [el, el.getBoundingClientRect()] as const);
  for (const [el, r] of rects) {
    const x = last.x - r.left;
    const y = last.y - r.top;
    const dx = Math.max(-x, 0, x - r.width);
    const dy = Math.max(-y, 0, y - r.height);
    followers.get(el)?.move(x, y, Math.hypot(dx, dy));
  }
}

function onMove(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  last = { x: e.clientX, y: e.clientY };
  // One measurement per frame, however many events arrive.
  if (!frame) frame = requestAnimationFrame(measure);
}

function onOut(e: PointerEvent) {
  // Left the window altogether.
  if (!e.relatedTarget) for (const f of followers.values()) f.leave();
}

function start() {
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onOut);
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) onScreen.add(e.target);
      else if (onScreen.delete(e.target)) followers.get(e.target)?.leave();
    }
  });
}

function stop() {
  window.removeEventListener("pointermove", onMove);
  document.removeEventListener("pointerout", onOut);
  observer?.disconnect();
  observer = null;
  onScreen.clear();
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

/** Follows the pointer for one element, until the returned function is called. */
export function followPointer(el: Element, follower: Follower): () => void {
  if (followers.size === 0) start();
  followers.set(el, follower);
  observer?.observe(el);
  return () => {
    followers.delete(el);
    onScreen.delete(el);
    observer?.unobserve(el);
    if (followers.size === 0) stop();
  };
}
