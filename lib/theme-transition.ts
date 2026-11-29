"use client";

/**
 * Switches the colour theme with a quick cross-fade instead of a hard cut
 * (owner, 28 November 2026). The browser snapshots the page, the new theme's
 * class goes on <html> at once inside the transition, and the two pictures
 * fade into each other (timing in globals.css). next-themes then records the
 * choice and re-applies the same class, which changes nothing.
 *
 * Without the View Transitions API, or with reduced motion asked for, it is
 * the plain switch it always was.
 */
export function switchTheme(next: string, setTheme: (t: string) => void) {
  const root = document.documentElement;
  const resolved =
    next === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : next;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const already = root.classList.contains("dark") === (resolved === "dark");

  if (reduce || already || typeof document.startViewTransition !== "function") {
    setTheme(next);
    return;
  }
  document.startViewTransition(() => {
    root.classList.toggle("dark", resolved === "dark");
    root.classList.toggle("light", resolved === "light");
    root.style.colorScheme = resolved;
    setTheme(next);
  });
}
