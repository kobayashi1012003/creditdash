"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Card } from "@/data/types";
import { SCREEN_H, SCREEN_W, TrackerScreen } from "@/components/landing/tracker-screen";

/**
 * The home page's hero: a laptop drawn in code that opens as the page
 * loads, with the Tracker on its screen (owner, 28 November 2026, after a
 * rendered MacBook clip). The lid swings up from closed while the scene
 * settles back, the screen switches on as the lid arrives, and the
 * Tracker then ticks off its last few months.
 *
 * The screen is the real Tracker layout at desktop size, scaled to fit, so
 * it stays sharp at any width and follows the app when the app changes.
 * A one-time entrance, so it runs longer than routine motion; transform and
 * opacity only. Reduced motion: shown open, the screen fading in.
 */

const EASE = [0.23, 1, 0.32, 1] as const;

export function Laptop({ cards }: { cards: Card[] }) {
  const reduce = useReducedMotion();
  const screenRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [on, setOn] = useState(false);

  // Fit the 1280 by 800 screen to whatever width the lid is drawn at.
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / SCREEN_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[720px] [perspective:2200px]">
      <motion.div
        initial={reduce ? false : { transform: "translateY(28px) scale(1.06)" }}
        animate={{ transform: "translateY(0px) scale(1)" }}
        transition={{ duration: 1.6, ease: EASE }}
      >
        {/* Lid: hinged at its bottom edge. */}
        <motion.div
          className="relative origin-bottom [transform-style:preserve-3d]"
          initial={reduce ? false : { transform: "rotateX(-88deg)" }}
          animate={{ transform: "rotateX(0deg)" }}
          transition={{ duration: 1.25, delay: 0.2, ease: EASE }}
          onAnimationComplete={() => setOn(true)}
        >
          <div className="relative rounded-[2.4%/3.8%] bg-[var(--cd-device-bezel)] p-[1.7%] pb-[2.4%] ring-1 ring-[var(--cd-device-edge)]">
            {/* Camera notch */}
            <span
              aria-hidden
              className="absolute top-0 left-1/2 h-[3.1%] w-[11%] -translate-x-1/2 rounded-b-[6px] bg-[var(--cd-device-bezel)]"
            />
            <div
              ref={screenRef}
              className="relative aspect-[16/10] overflow-hidden rounded-[0.6%] bg-[var(--cd-device-base-shade)] shadow-[0_0_120px_var(--cd-device-glow)]"
            >
              <motion.div
                inert
                aria-hidden
                className="absolute top-0 left-0 origin-top-left"
                style={{ width: SCREEN_W, height: SCREEN_H, scale: scale || 0.0001 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: scale && (on || reduce) ? 1 : 0 }}
                transition={{ duration: reduce ? 0.2 : 0.5, ease: EASE }}
              >
                <TrackerScreen cards={cards} playing={on && !reduce} />
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Base: a thin slab, wider than the lid, with the opening lip. */}
        <div className="relative -mx-[7%] h-[clamp(9px,1.7vw,16px)] rounded-t-[3px] rounded-b-[45%_100%] bg-[linear-gradient(to_bottom,var(--cd-device-edge),var(--cd-device-base)_35%,var(--cd-device-base-shade))]">
          <span
            aria-hidden
            className="absolute top-0 left-1/2 h-[45%] w-[15%] -translate-x-1/2 rounded-b-[8px] bg-[var(--cd-device-base-shade)]"
          />
        </div>
      </motion.div>
    </div>
  );
}
