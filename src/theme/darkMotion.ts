import type { Variants } from "framer-motion";
import { MASK_DURATION, MASK_TIMES } from "@/theme/motion";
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
