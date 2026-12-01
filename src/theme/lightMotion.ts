import type { Variants } from "framer-motion";
import { MAP_ENTER_SEC, mapScreenVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Light-only (Persona 3 mood: smooth, flowing, watery) transition timing.
 * Dark reads none of this (CLAUDE.md, theme separation).
 */

const SMOOTH = MOTION_TOKENS.light.ease;

/**
 * The RIPPLE, for the light map: open sends 2-3 soft rings out from the
 * centre like a drop into water, 70ms apart; close and travel send one as the
 * page surfaces. lightRipple.ts draws them.
 */
export const LIGHT_RIPPLE_SEC = 0.36;
export const LIGHT_RIPPLE_STAGGER = 0.07;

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
