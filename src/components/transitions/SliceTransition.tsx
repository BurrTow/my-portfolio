import {
  AnimatePresence,
  motion,
  type TargetAndTransition,
  type Variants,
} from "framer-motion";
import { useRef, type ReactNode } from "react";
import { sliceVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import {
  DARK_TAB_TRANSITION,
  darkCutVariants,
  darkDealVariants,
  darkDrawVariants,
  darkSliceVariants,
} from "@/theme/darkMotion";
import type { TabId } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { isTravel } from "@/components/transitions/tabChangeKind";
// Also, as a side effect, plays the old page's half of the dark draw and
// deal (and the low tier's fade) on dark nav changes.
import {
  navDirection,
  riseRotation,
  stageDarkPage,
} from "@/components/transitions/darkCards";
import { TabStaggerSilenced } from "@/components/transitions/tabStagger";
import { RestingDeck } from "@/components/transitions/RestingDeck";

// The exiting child can't re-render, so its exit is resolved from
// AnimatePresence's `custom`: the variants saved at this tab change. Dark
// travel keeps the spin's timing; a dark nav change draws or deals the new
// page while darkCards.ts moves the old one (cuts under its fade on the low
// tier). Every exit listed below is a plain object, never a resolver.
const savedExit = (base: Variants) => base.exit as TargetAndTransition;
const WITH_SAVED_EXIT = new Map(
  [
    sliceVariants,
    darkSliceVariants,
    darkDrawVariants,
    darkDealVariants,
    darkCutVariants,
  ].map((v): [Variants, Variants] => [v, { ...v, exit: savedExit }]),
);

/**
 * Wraps tab content with a diagonal clip-path wipe between panels. Keyed by
 * `id` so switching tabs always re-triggers the exit/enter sequence.
 *
 * Dark has its own timing (theme/darkMotion.ts) and makes the page the front
 * card of a deck (.dark-card); light keeps sliceVariants and renders neither.
 */
export function SliceTransition({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  // Only for the deck and the card class; the transition style itself is
  // saved per tab change below.
  const dark = useThemeStore((s) => s.theme === "dark");
  // Style saved once per tab change, read at the same moment MaskWipe saves
  // its own, so a toggle mid-transition can't mix dark and light animations.
  const saved = useRef<{
    id: string;
    base: Variants;
    dir: number;
    rise: number;
  } | null>(null);
  if (saved.current?.id !== id) {
    const darkNow = useThemeStore.getState().theme === "dark";
    const low = usePerfStore.getState().tier === "low";
    const base = !darkNow
      ? sliceVariants
      : isTravel()
        ? darkSliceVariants
        : low
          ? darkCutVariants
          : DARK_TAB_TRANSITION[id as TabId] === "deal"
            ? darkDealVariants
            : darkDrawVariants;
    const dir = saved.current ? navDirection(saved.current.id, id) : 1;
    saved.current = { id, base, dir, rise: riseRotation() };
  }
  const { base, dir, rise } = saved.current;
  const card = dark ? "dark-card" : undefined;

  if (reducedMotion) {
    return (
      <>
        {dark && <RestingDeck />}
        <div key={id} className={card}>
          {children}
        </div>
      </>
    );
  }

  const cardMove = base === darkDrawVariants || base === darkDealVariants;
  return (
    <>
      {dark && <RestingDeck />}
      <AnimatePresence mode="wait" custom={base}>
        <motion.div
          key={id}
          initial="initial"
          animate="enter"
          exit="exit"
          variants={WITH_SAVED_EXIT.get(base)}
          // Draw and deal: the heading and cards pop in while the page
          // settles, and media waits behind a placeholder until it lands.
          ref={cardMove ? stageDarkPage : undefined}
          // Light's enter reads the light tokens, as before; the deal comes
          // from below (1) or above (-1); the draw starts on the top resting
          // card's tilt.
          custom={
            base === sliceVariants
              ? MOTION_TOKENS.light
              : base === darkDealVariants
                ? dir
                : base === darkDrawVariants
                  ? rise
                  : undefined
          }
          className={card}
          // Dark: turn around the top-right corner, like the resting cards.
          style={dark ? { originX: 1, originY: 0 } : undefined}
        >
          <TabStaggerSilenced.Provider value={cardMove}>
            {children}
          </TabStaggerSilenced.Provider>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
