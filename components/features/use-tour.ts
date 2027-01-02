"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";

/**
 * A demo that steps through its states by itself: every `ms`, only while it
 * is on screen and the tab is showing, never under reduced motion, and for
 * good once someone picks a state themselves. `delay` holds the first step
 * back, for a demo that opens with an entrance of its own.
 */
export function useTour<T extends HTMLElement = HTMLDivElement>(count: number, ms: number, delay = 0) {
  const ref = useRef<T>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [touring, setTouring] = useState(true);

  useEffect(() => {
    if (!touring || reduce || !inView) return;
    let id = 0;
    const step = () => {
      if (!document.hidden) setIndex((i) => (i + 1) % count);
      id = window.setTimeout(step, ms);
    };
    id = window.setTimeout(step, ms + delay);
    return () => window.clearTimeout(id);
  }, [touring, reduce, inView, count, ms, delay]);

  const pick = (next: number) => {
    setTouring(false);
    setIndex(next);
  };
  return { ref, index, pick, touring };
}
