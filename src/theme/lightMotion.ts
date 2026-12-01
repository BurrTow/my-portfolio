import type { Variants } from "framer-motion";
import { MAP_ENTER_SEC, mapScreenVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Light-only (Persona 3 mood: smooth, flowing, watery) transition timing.
 * Dark reads none of this (CLAUDE.md, theme separation).
 */

const SMOOTH = MOTION_TOKENS.light.ease;
/** Even ease-in-out, not front-loaded: ~12% of the change in its first quarter. */
const EVEN: readonly [number, number, number, number] = [0.45, 0, 0.55, 1];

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
 * Light page entrance where no flip or splash stages the page (page load,
 * travel from the map, the low tier's fade): the new page's content rises
 * in. Delays are from the page's mount. Readable by ~350ms.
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

/**
 * Light nav tab changes (lightFlip.ts): the old page goes at once, under its
 * copy, and the new page is there at once, facing away (the FLIP), clipped
 * to nothing (the SPLASH) or under the copy's fade (the low tier). The flip
 * and splash objects are copies, separate only so SliceTransition can tell
 * the three apart.
 */
export const lightCutVariants: Variants = {
  initial: { opacity: 1 },
  enter: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0 } },
};
export const lightFlipVariants: Variants = { ...lightCutVariants };
export const lightSplashVariants: Variants = { ...lightCutVariants };

/**
 * The tab SPLASH (phones, touch, the mid tier), on the dark PULL's timing
 * (DARK_PULL_SEATED: in view by ~370ms, seated at 430ms, popped in by
 * ~500ms), ms from the tap:
 *   0-480    one irregular, wavy-edged shape, like water spreading, grows
 *            from the tapped nav item just until it covers the visible card,
 *            turning `turn` degrees; the even ease-in-out drives the share
 *            of the card covered (not the size), so the coverage itself
 *            spreads evenly: ~12% in the first quarter, ~90% by ~380ms
 *   290-480  its edge line fades
 *   100-~350 the title's letters and the cards rise (fewer staggered slots
 *            than the flip): readable by ~380ms
 *   480      media fades in
 */
export const LIGHT_SPLASH = { sec: 0.48, ease: EVEN, turn: 15, contentAt: 0.1, slots: 4 };

/**
 * The FLIP (desktop, high tier), deliberately calmer and longer than dark's
 * moves, ms from the tap:
 *   0-110    lift: the card rises 6px and grows to 1.03 (light ease-out)
 *   110-650  turn: rotateY 180 on an even ease-in-out, so the edge-on middle
 *            (~380) is seen; under 25% of the turn in its first quarter
 *   380-560  glint: crosses the incoming face from edge-on
 *   650      the new page faces front; title and cards start rising
 *   650-760  settle: back to flat and level (light ease-out, no wobble);
 *            the transform is then cleared
 * Then the title's letters rise (LIGHT_REVEAL.letter), the underline draws,
 * and each card or panel drifts up 30ms apart. Low tier: the old page's copy
 * fades out over LIGHT_FADE_SEC.
 */
export const LIGHT_FLIP = {
  lift: 0.11,
  turn: 0.54,
  settle: 0.11,
  glint: 0.18,
  scale: 1.03,
  rise: -6,
};
export const LIGHT_FLIP_EASE = EVEN;
/** When the new page faces front, and when the card is flat again. */
export const LIGHT_FLIP_TURNED = LIGHT_FLIP.lift + LIGHT_FLIP.turn;
export const LIGHT_FLIP_SEC = LIGHT_FLIP_TURNED + LIGHT_FLIP.settle;
export const LIGHT_FADE_SEC = 0.15;

/**
 * The SWEEP, layered with the flip and the splash (lightFlip.ts): soft blue
 * bars cross the viewport behind the tarot card, over the background, from
 * the moment the tab is set, so they lead the flip's turn (from 110ms) and
 * the splash's visible spread. Each bar has its own width (share of the
 * viewport) and speed, staggered 50ms, on an even ease (not front-loaded),
 * and all have cleared before the card lands:
 *   flip (high):         4 bars, 0-730ms (the flip lands at 760); 44% of
 *                        the width at most if all were on screen at once
 *   splash (mid, phones): 2 bars, 0-410ms (the splash covers at 480); 21%
 * Readability is the card's alone (~650ms flip, ~380ms splash): the bars are
 * behind it.
 */
export const LIGHT_SWEEP = {
  flip: [
    { w: 0.1, sec: 0.56 },
    { w: 0.14, sec: 0.6 },
    { w: 0.08, sec: 0.52 },
    { w: 0.12, sec: 0.58 },
  ],
  splash: [
    { w: 0.12, sec: 0.38 },
    { w: 0.09, sec: 0.36 },
  ],
  stagger: 0.05,
  skew: 12,
  ease: EVEN,
};
export const LIGHT_REVEAL = {
  letter: { step: 0.015, duration: 0.28 },
  underline: { delay: 0.08, duration: 0.3 },
  items: { at: 0.06, step: 0.03, slots: 6, duration: 0.3 },
  media: 0.2,
  ease: SMOOTH,
};
