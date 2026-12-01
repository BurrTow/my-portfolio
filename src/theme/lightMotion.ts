import type { Variants } from "framer-motion";
import { MAP_ENTER_SEC, mapScreenVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Light-only (Persona 3 mood: smooth, flowing, watery) transition timing.
 * Dark reads none of this (CLAUDE.md, theme separation).
 */

const SMOOTH = MOTION_TOKENS.light.ease;

/**
 * The RIPPLE, for the light map: one slow, soft wave spreading from the
 * screen centre like a drop into water, on open, close and travel alike.
 * lightRipple.ts draws it. Slow on purpose, so it reads as fluid: the map is
 * readable by ~350ms and the wave keeps spreading over it.
 */
export const LIGHT_RIPPLE_SEC = 0.7;

/**
 * Map overlay, light. custom: { low, instantOpen }. With the ripple it
 * surfaces as the first ring passes (a smooth rise, no overshoot, readable by
 * ~350ms) and sinks away as the outward ring goes on close. The low tier has
 * no ripple and crossfades in ~150ms; a map opened by page load keeps the
 * original scale-and-fade. Travel is the original fade.
 */
type LightMapCustom = { low: boolean; instantOpen: boolean };
const LOW_FADE = { duration: 0.15, ease: "easeOut" as const };
export const lightMapScreenVariants: Variants = {
  initial: ({ instantOpen }: LightMapCustom) =>
    instantOpen ? { scale: 0.95, opacity: 0 } : { y: 12, opacity: 0 },
  enter: ({ low, instantOpen }: LightMapCustom) => ({
    y: 0,
    scale: 1,
    opacity: 1,
    transition: low
      ? LOW_FADE
      : instantOpen
        ? { duration: MAP_ENTER_SEC, ease: SMOOTH }
        : { delay: 0.1, duration: 0.25, ease: SMOOTH },
  }),
  travel: mapScreenVariants.travel,
  exit: ({ low }: LightMapCustom) => ({
    y: low ? 0 : 8,
    opacity: 0,
    transition: low ? LOW_FADE : { duration: 0.18, ease: "easeIn" as const },
  }),
};

/**
 * Light tab change: after the bar sweep (LightWipe; it covers at ~230ms and
 * clears by ~660ms), the new page's content follows the bars out. Delays are
 * from the page's mount, ~50ms after the change. Readable by ~350ms.
 *   heading: letters rise from just below and settle, 20ms apart
 *   underline: draws in from left to right as the letters land
 *   items: each card or panel drifts up softly, 30ms apart
 */
export const LIGHT_CONTENT_AT = 0.15;
export const lightHeadingContainer: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: 0.02, delayChildren: LIGHT_CONTENT_AT } },
};
export const lightHeadingLetter: Variants = {
  initial: { y: "40%", opacity: 0 },
  enter: { y: "0%", opacity: 1, transition: { duration: 0.36, ease: SMOOTH } },
};
export const LIGHT_UNDERLINE = { delay: LIGHT_CONTENT_AT + 0.08, duration: 0.32, ease: SMOOTH };
export const lightStaggerContainer: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: 0.03, delayChildren: LIGHT_CONTENT_AT + 0.05 } },
};
