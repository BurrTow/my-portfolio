import type { Variants } from "framer-motion";
import { MASK_DURATION, MASK_TIMES, mapScreenVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Dark-only (Persona 5) tab-change timing: DarkWipe's panels and the tab
 * content's dark variants. Light reads none of this (CLAUDE.md, theme
 * separation).
 *
 * Rhythm, measured from a Persona 5 menu: old content leaves in ~100ms, each
 * panel slams across in under ~120ms with a hard stop, layers ~70ms apart,
 * new content readable by ~300ms while the last panel is still leaving, and
 * never a full-screen hold. Timeline (s): red in 0.081-0.161, black in
 * 0.151-0.231, content pops in from 0.231, black gone by 0.331.
 */

/** The shared cover point (0.231s), so dark lands where light does. */
export const DARK_COVER = MASK_DURATION * MASK_TIMES[1];
export const DARK_SWEEP_IN = 0.08;
export const DARK_SWEEP_OUT = 0.1;
export const DARK_STAGGER = 0.07;
/** Hard stop, no overshoot; on the way out it starts at full speed, so a
 * panel never rests at the cover point. */
export const DARK_SLAM: [number, number, number, number] = [0.05, 0.9, 0.1, 1];

const EXIT = 0.1;

/** Tab content: quick fade-and-shrink out, then a pop in at the cover point. */
export const darkSliceVariants: Variants = {
  initial: { opacity: 0, scale: 0.97 },
  enter: {
    opacity: 1,
    scale: 1,
    transition: {
      // AnimatePresence "wait" starts this once the exit has finished.
      delay: DARK_COVER - EXIT,
      duration: 0.15,
      ease: MOTION_TOKENS.dark.ease,
      opacity: { delay: DARK_COVER - EXIT, duration: 0.1, ease: "easeOut" },
    },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: EXIT, ease: "easeIn" },
  },
};

/**
 * Nav tab change: the SPLIT. playDarkSplit draws the outgoing page as two
 * static halves that slide apart, so the real outgoing content leaves at once
 * and the new page pops in underneath, readable by ~300ms. Travel keeps the
 * slash above.
 */
export const DARK_SPLIT_SEC = 0.28;
export const DARK_SPLIT_EASE: [number, number, number, number] = [0.65, 0, 0.35, 1];
/** Seam tilt, rising to the right. */
export const DARK_SPLIT_ANGLE_DEG = 5;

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

/** Nav tab change on the low tier: a ~150ms crossfade instead of the split. */
export const darkFadeVariants: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.08, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.07, ease: "easeIn" } },
};

/**
 * Map open/close: the SPIN. In dark the map draws its own copy of the page
 * background (DarkMapBackdrop) and turns it from the page composition (0deg)
 * to the map's (DARK_SPIN_DEG), and back on Close or Esc. Travel snaps it back
 * under the slash instead, so there is never a double transition.
 */
export const DARK_SPIN_SEC = 0.5;
export const DARK_SPIN_DEG = 105;
export const DARK_SPIN_SCALE = 1.15;
export const DARK_SPIN_EASE: [number, number, number, number] = [0.65, 0, 0.35, 1];
/** Low tier: a quick fade through near-black instead of the spin. */
export const DARK_SPIN_FADE_SEC = 0.15;

/**
 * Map overlay, dark. Opaque from the first frame: the spin must never run
 * under a translucent full-viewport layer (docs/performance.md). On Close it
 * fades only once the reverse spin has settled; travel is light's fade.
 */
export const darkMapScreenVariants: Variants = {
  initial: { opacity: 1 },
  enter: { opacity: 1 },
  travel: mapScreenVariants.travel,
  // custom: whether this is the low tier, whose crossfade is shorter.
  exit: (low: boolean) => ({
    opacity: 0,
    transition: {
      delay: low ? DARK_SPIN_FADE_SEC : DARK_SPIN_SEC,
      duration: 0.08,
      ease: "easeIn",
    },
  }),
};
