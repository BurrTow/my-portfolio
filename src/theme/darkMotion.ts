import type { Variants } from "framer-motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Dark-only (Persona 5) transition timing: the starburst spin for the map
 * (darkSpin.ts), the whole-screen split for nav tab changes (darkSplit.ts),
 * and the tab content's dark variants. Light reads none of this (CLAUDE.md,
 * theme separation).
 */

/**
 * The SPIN, for map open (clockwise), close and travel (counter-clockwise).
 * Its layers and timeline live in darkSpin.ts; the scene swaps at
 * DARK_SPIN_SWAP, during the burst's impact hold, and the incoming view is
 * readable by ~350ms.
 */
export const DARK_SPIN_SWAP = 0.2;

const EXIT = 0.1;

/** Travel from the map: the destination pops in at the spin's swap. */
export const darkSliceVariants: Variants = {
  initial: { opacity: 0, scale: 0.97 },
  enter: {
    opacity: 1,
    scale: 1,
    transition: {
      // AnimatePresence "wait" starts this once the exit has finished.
      delay: DARK_SPIN_SWAP - EXIT,
      duration: 0.15,
      ease: MOTION_TOKENS.dark.ease,
      opacity: { delay: DARK_SPIN_SWAP - EXIT, duration: 0.1, ease: "easeOut" },
    },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: EXIT, ease: "easeIn" },
  },
};

/**
 * Nav tab change: the SPLIT. darkSplit.ts draws the whole old screen as two
 * static halves that slide apart, so the real outgoing content leaves at once
 * and the new page pops in underneath, readable by ~300ms.
 */
export const DARK_SPLIT_SEC = 0.28;
export const DARK_SPLIT_EASE: [number, number, number, number] = [0.65, 0, 0.35, 1];
/** Seam tilt, rising to the right. */
export const DARK_SPLIT_ANGLE_DEG = 5;
/** Low tier: the old screen's copy fades out over the new one instead. */
export const DARK_SPLIT_FADE_SEC = 0.15;

export const darkSplitVariants: Variants = {
  initial: { opacity: 0.6, scale: 0.98 },
  enter: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.2,
      ease: MOTION_TOKENS.dark.ease,
      opacity: { duration: 0.2, ease: "easeOut" },
    },
  },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/**
 * Nav tab change on the low tier: the content swaps at once, under the old
 * screen's fading copy, so nothing animates beneath that translucent layer
 * (docs/performance.md).
 */
export const darkCutVariants: Variants = {
  initial: { opacity: 1 },
  enter: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/**
 * Map overlay, dark. custom: { low, instantOpen }. With the spin, the overlay
 * itself just switches on at the swap (its parts assemble in a stagger,
 * assembleMapUI) and switches off at the swap on the way out, after its parts
 * have left. The low tier has no spin and crossfades in ~150ms; a map opened
 * by page load appears at once. The overlay's fade runs over the page while
 * mapOpen is still true, so BackgroundFX is frozen under it
 * (docs/performance.md).
 */
const LOW_FADE = 0.15;
type DarkMapCustom = { low: boolean; instantOpen: boolean };
const leave = ({ low }: DarkMapCustom) => ({
  opacity: 0,
  transition: low
    ? { duration: LOW_FADE, ease: "easeOut" as const }
    : { delay: DARK_SPIN_SWAP - 0.03, duration: 0.04, ease: "easeIn" as const },
});

export const darkMapScreenVariants: Variants = {
  initial: { opacity: 0 },
  enter: ({ low, instantOpen }: DarkMapCustom) => ({
    opacity: 1,
    transition: instantOpen
      ? { duration: 0 }
      : low
        ? { duration: LOW_FADE, ease: "easeOut" as const }
        : { delay: DARK_SPIN_SWAP - 0.02, duration: 0.03, ease: "easeOut" as const },
  }),
  travel: leave,
  exit: leave,
};
