"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { money } from "@/lib/format";

/**
 * A money figure that counts to its new value instead of jumping (the
 * Tracker's summary, owner, 28 November 2026). Under reduced motion it
 * simply changes. The text is the real value for screen readers at once.
 */
export function CountUp({ value, format = money }: { value: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => format(Math.round(v * 100) / 100));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.6, ease: [0.23, 1, 0.32, 1] });
    return () => controls.stop();
  }, [mv, value, reduce]);
  return (
    <>
      <motion.span aria-hidden>{text}</motion.span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
