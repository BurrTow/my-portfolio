import type { Variants } from "framer-motion";
import type { TabId } from "@/store/useUIStore";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Dark-only (Persona 5) transition timing: the starburst spin for the map
 * (darkSpin.ts), the card draw and deal for nav tab changes (darkCards.ts),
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
 * Nav tab changes in dark are CARD moves on a permanent deck: the page is the
 * front card and two resting cards sit behind it. Which move plays is chosen
 * by DESTINATION tab. Travel from the map always spins; the low tier always
 * crossfades. darkCards.ts holds both timelines.
 *   draw: the old page is flicked off and the top resting card rises to the
 *         front carrying the new page.
 *   deal: the old page drops back into the stack and the new page is dealt
 *         on top from the side.
 */
export const DARK_TAB_TRANSITION: Record<TabId, "draw" | "deal"> = {
  projects: "draw",
  certificates: "deal",
  repos: "draw",
  resume: "deal",
  about: "draw",
};

/**
 * The resting cards' poses behind the page, nearest first: down-right and
 * tilted back, turning around their top-right corner so the top edge stays
 * put. `rotate` is the most tilt; restingPose caps it by page height.
 */
export const DECK_POSES = [
  { x: 10, y: 10, rotate: -1.5 },
  { x: 20, y: 20, rotate: -3 },
] as const;
/**
 * The most a card's tilt may push its bottom out sideways, in px. On a
 * normal-height page this is what the full tilt gave before, so the look is
 * unchanged; on a long page the tilt shrinks so the peek stays the same.
 */
const TILT_REACH_PX = [12, 24];

/**
 * A resting card's pose for a page `height` px tall. SliceTransition's deck
 * and darkCards.ts both read it, so the two always agree.
 */
export const restingPose = (i: 0 | 1, height: number) => {
  const { x, y, rotate } = DECK_POSES[i];
  const cap = (Math.asin(Math.min(1, TILT_REACH_PX[i] / Math.max(height, 1))) * 180) / Math.PI;
  return { x, y, rotate: -Math.min(-rotate, cap) };
};
/** The same pose as Framer Motion writes it, for the static resting style. */
export const deckPose = ({ x, y, rotate }: { x: number; y: number; rotate: number }) =>
  `translateX(${x}px) translateY(${y}px) rotate(${rotate}deg)`;

/** Low tier: the old page's copy fades out over the new one. */
export const DARK_CARD_FADE_SEC = 0.15;

/**
 * DRAW: the new page starts on the top resting card's pose (custom: its
 * tilt, measured on the old page) and rises to the front, overshooting
 * slightly on the way in. It mounts ~1 frame after the change, behind the old
 * page's flicked copy.
 */
export const DARK_RISE_DELAY = 0.06;
export const DARK_RISE_SEC = 0.2;
export const darkDrawVariants: Variants = {
  initial: (rotate: number) => ({ ...DECK_POSES[0], rotate, scale: 0.98 }),
  enter: {
    x: 0,
    y: 0,
    rotate: 0,
    scale: 1,
    transition: { delay: DARK_RISE_DELAY, duration: DARK_RISE_SEC, ease: MOTION_TOKENS.dark.ease },
  },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/**
 * DEAL: the new page is dealt on top, carrying its content, from the right:
 * from below when moving down the nav and from above when moving up (custom:
 * 1 down, -1 up), snapping in on the dark overshoot curve.
 */
export const DARK_DEAL_DELAY = 0.11;
export const DARK_DEAL_SEC = 0.18;
export const darkDealVariants: Variants = {
  initial: (dir: number) => ({ x: "40%", y: `${12 * dir}vh`, rotate: 5 * dir, opacity: 0 }),
  enter: {
    x: 0,
    y: 0,
    rotate: 0,
    opacity: 1,
    transition: {
      delay: DARK_DEAL_DELAY,
      duration: DARK_DEAL_SEC,
      ease: MOTION_TOKENS.dark.ease,
      opacity: { delay: DARK_DEAL_DELAY, duration: 0.06, ease: "easeOut" },
    },
  },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/**
 * Nav tab change on the low tier: the content swaps at once, under the old
 * page's fading copy, so nothing animates beneath that translucent layer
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
