import type { Variants } from "framer-motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Dark-only (Persona 5) transition timing: the starburst spin for the map
 * (darkSpin.ts), the card pull for nav tab changes (darkCards.ts),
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
 * Every dark nav tab change is one card move on a permanent deck: the page
 * is the front card and two resting cards sit behind it. darkCards.ts holds
 * the timeline. Travel from the map always spins; the low tier always
 * crossfades; reduced motion cuts.
 */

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
 * PULL (desktop), ms from the tab being set; the page mounts ~16ms in:
 *   30-170   slides out from behind the deck (z 0) to the side, drifting
 *            the nav's way and tilting 5deg, at 0.94
 *   170-230  lifts toward the viewer: up to 1.04 and 7px higher; it moves in
 *            front of the deck at 200, mid-lift, so it reads as rising above
 *            the stack
 *   230-370  travels over the deck to the front along an arc, fully in view,
 *            the tilt easing out, decelerating with no overshoot
 *   370-430  seats: a tiny press (0.995 to 1) as it lands
 * Every value ends at its default, so Framer Motion leaves `transform: none`
 * and the text renders crisp. custom: { dir: 1 down the nav / -1 up,
 * drift: the slide's vertical px, out: the slide's horizontal px }.
 */
const PULL_MOUNT_MS = 16;
const PULL_MS = [30, 170, 230, 370];
/** When the page is seated, in seconds from the tab being set. */
export const DARK_PULL_SEATED = 0.43;
const PULL_SWAP = 0.2;
const pullSpan = DARK_PULL_SEATED * 1000 - PULL_MOUNT_MS;
const pullTimes = [0, ...PULL_MS.map((ms) => (ms - PULL_MOUNT_MS) / pullSpan), 1];
/** The settle: a smooth stop with no overshoot or wobble. */
const SEAT: [number, number, number, number] = [0.22, 1, 0.36, 1];
type PullCustom = { dir: number; drift: number; out: number };
export const darkPullVariants: Variants = {
  initial: { x: 0, y: 0, rotate: 0, scale: 0.94, zIndex: 0 },
  enter: ({ dir, drift, out }: PullCustom) => {
    const timing = { duration: pullSpan / 1000, times: pullTimes };
    return {
      //    mount  slide out  lifted         travelled  seated
      x: [0, 0, out, out, 0, 0],
      y: [0, 0, drift, drift - 7, 0, 0],
      rotate: [0, 0, 5 * dir, 4 * dir, 0, 0],
      scale: [0.94, 0.94, 0.94, 1.04, 0.995, 1],
      zIndex: 4,
      transition: {
        ...timing,
        ease: ["linear", "easeOut", "easeOut", SEAT, "easeOut"],
        // A different curve from x on the way back, so the path is an arc.
        y: { ...timing, ease: ["linear", "easeOut", "easeOut", "easeInOut", "easeOut"] },
        // In front mid-lift, all at once.
        zIndex: { delay: PULL_SWAP - PULL_MOUNT_MS / 1000, duration: 0 },
      },
    };
  },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/**
 * SLIDE (below 768px or touch): no deck, no layer swap. The new page slides
 * in from the side the nav moved toward (custom: 1 down, -1 up) while
 * darkCards.ts slides the old one out the other way.
 */
export const DARK_SLIDE_DELAY = 0.06;
export const DARK_SLIDE_SEC = 0.22;
export const darkSlideVariants: Variants = {
  initial: (dir: number) => ({ x: `${30 * dir}%`, opacity: 0 }),
  enter: {
    x: "0%",
    opacity: 1,
    transition: {
      delay: DARK_SLIDE_DELAY,
      duration: DARK_SLIDE_SEC,
      ease: MOTION_TOKENS.dark.ease,
      opacity: { delay: DARK_SLIDE_DELAY, duration: 0.1, ease: "easeOut" },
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
