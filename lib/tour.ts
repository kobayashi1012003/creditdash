"use client";

/**
 * The clock for the home page's scripted demos (the laptop's Tracker, the
 * Wallet showcase). `wait(ms)` resolves after that much time on screen:
 * time passes only while the demo is in view and the tab is showing, so a
 * demo scrolled past picks up where it left off. Real elapsed time, not
 * counted ticks, because a background tab slows timers to once a second.
 * `stop()` makes every pending and later wait reject with "stopped".
 */
export function tourClock(target: Element | null) {
  let stopped = false;
  let visible = false;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  if (target) io.observe(target);

  function wait(ms: number): Promise<void> {
    return new Promise((resolve, reject) => {
      let left = ms;
      let last = performance.now();
      const tick = () => {
        if (stopped) return reject(new Error("stopped"));
        const now = performance.now();
        // A long gap (a sleeping laptop) counts as one short step.
        if (visible && !document.hidden) left -= Math.min(now - last, 100);
        last = now;
        if (left <= 0) resolve();
        else window.setTimeout(tick, 40);
      };
      tick();
    });
  }

  return {
    wait,
    stop() {
      stopped = true;
      io.disconnect();
    },
  };
}
