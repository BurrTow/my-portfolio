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
  darkCutVariants,
  darkPullVariants,
  darkSliceVariants,
  darkSlideVariants,
} from "@/theme/darkMotion";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { isTravel } from "@/components/transitions/tabChangeKind";
// Also, as a side effect, plays the old page's half of the dark pull or
// slide (and the low tier's fade) on dark nav changes.
import {
  isCompact,
  navDirection,
  pullDistance,
  stageDarkPage,
} from "@/components/transitions/darkCards";
import { TabStaggerSilenced } from "@/components/transitions/tabStagger";
// Also, as a side effect, plays the old page's half of the light flip or
// splash (and the low tier's fade) on light nav changes.
import { lightTabMove, stageLightPage } from "@/components/transitions/lightFlip";
import {
  lightCutVariants,
  lightFlipVariants,
  lightSplashVariants,
} from "@/theme/lightMotion";
import { RestingDeck } from "@/components/transitions/RestingDeck";
import { TarotFrame } from "@/components/layout/TarotFrame";
import { LightCardRipple } from "@/components/ui/LightCardRipple";

// The exiting child can't re-render, so its exit is resolved from
// AnimatePresence's `custom`: the variants saved at this tab change. Dark
// travel keeps the spin's timing; a dark nav change pulls the new page out
// of the deck (slides it in on phones and touch) while darkCards.ts moves the
// old one (cuts under its fade on the low tier). Every exit listed below is a plain object, never a resolver.
const LIGHT_BASE = {
  flip: lightFlipVariants,
  splash: lightSplashVariants,
  fade: lightCutVariants,
};

const savedExit = (base: Variants) => base.exit as TargetAndTransition;
const WITH_SAVED_EXIT = new Map(
  [
    sliceVariants,
    darkSliceVariants,
    darkPullVariants,
    darkSlideVariants,
    darkCutVariants,
    lightCutVariants,
    lightFlipVariants,
    lightSplashVariants,
  ].map((v): [Variants, Variants] => [v, { ...v, exit: savedExit }]),
);

/**
 * Wraps tab content with a diagonal clip-path wipe between panels. Keyed by
 * `id` so switching tabs always re-triggers the exit/enter sequence.
 *
 * Dark has its own timing (theme/darkMotion.ts) and makes the page the front
 * card of a deck (.dark-card); light keeps sliceVariants and sits the page on
 * a static tarot card (TarotFrame).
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
  } | null>(null);
  if (saved.current?.id !== id) {
    const darkNow = useThemeStore.getState().theme === "dark";
    const low = usePerfStore.getState().tier === "low";
    const base = !darkNow
      ? // Page load and travel keep the slice; a light nav change flips the
        // tarot card on a desktop at the high tier, splashes on phones, touch
        // and the mid tier, and fades on the low tier.
        !saved.current || isTravel()
        ? sliceVariants
        : LIGHT_BASE[lightTabMove()]
      : isTravel()
        ? darkSliceVariants
        : low
          ? darkCutVariants
          : isCompact()
            ? darkSlideVariants
            : darkPullVariants;
    const dir = saved.current ? navDirection(saved.current.id, id) : 1;
    saved.current = { id, base, dir };
  }
  const { base, dir } = saved.current;
  const card = dark ? "dark-card" : undefined;

  if (reducedMotion) {
    return (
      <>
        {dark ? (
          <RestingDeck />
        ) : (
          <>
            <TarotFrame id={id} />
            <LightCardRipple />
          </>
        )}
        <div key={id} className={card}>
          {children}
        </div>
      </>
    );
  }

  const cardMove = base === darkPullVariants || base === darkSlideVariants;
  const lightStaged = base === lightFlipVariants || base === lightSplashVariants;
  return (
    <>
      {dark ? (
        <RestingDeck />
      ) : (
        <>
          <TarotFrame id={id} />
          <LightCardRipple />
        </>
      )}
      <AnimatePresence mode="wait" custom={base}>
        <motion.div
          key={id}
          initial="initial"
          animate="enter"
          exit="exit"
          variants={WITH_SAVED_EXIT.get(base)}
          // Pull and slide: the heading and cards pop in while the page
          // settles, and media waits behind a placeholder until it lands.
          ref={cardMove ? stageDarkPage : lightStaged ? stageLightPage : undefined}
          // Light's enter reads the light tokens, as before. The pull slides
          // out 35% of the page's width (measured when the tab was set),
          // drifting down (1) or up (-1) the nav's way, 4% of the screen;
          // the slide comes in from that side.
          custom={
            base === sliceVariants
              ? MOTION_TOKENS.light
              : base === darkPullVariants
                ? { dir, drift: dir * 0.04 * window.innerHeight, out: pullDistance() }
                : base === darkSlideVariants
                  ? dir
                  : undefined
          }
          className={card}
          // Dark: turn around the top-right corner, like the resting cards.
          style={dark ? { originX: 1, originY: 0 } : undefined}
        >
          <TabStaggerSilenced.Provider value={cardMove || lightStaged}>
            {children}
          </TabStaggerSilenced.Provider>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
