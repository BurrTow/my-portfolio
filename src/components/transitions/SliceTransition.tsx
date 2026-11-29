import { AnimatePresence, motion, type Variant, type Variants } from "framer-motion";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { sliceVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import {
  darkFadeVariants,
  darkSliceVariants,
  darkSplitVariants,
} from "@/theme/darkMotion";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { isTravel } from "@/components/transitions/tabChangeKind";
import { playDarkSplit } from "@/components/transitions/darkSplit";

// The exiting child can't re-render, so its exit is resolved from
// AnimatePresence's `custom`: the variants saved at this tab change. Dark
// travel keeps the slash timing; a dark nav change splits (fades on low tier).
const savedExit = (base: Variants) => base.exit as Variant;
const WITH_SAVED_EXIT = new Map(
  [sliceVariants, darkSliceVariants, darkSplitVariants, darkFadeVariants].map(
    (v): [Variants, Variants] => [v, { ...v, exit: savedExit }],
  ),
);

/**
 * Wraps tab content with a diagonal clip-path wipe between panels. Keyed by
 * `id` so switching tabs always re-triggers the exit/enter sequence.
 *
 * Dark has its own timing (theme/darkMotion.ts); light keeps sliceVariants.
 */
export function SliceTransition({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const contentRef = useRef<HTMLDivElement>(null);
  // Style saved once per tab change, read at the same moment MaskWipe saves
  // its own, so a toggle mid-transition can't mix dark and light animations.
  // Not subscribed: a toggle alone never re-renders this.
  const saved = useRef<{
    id: string;
    base: Variants;
    split: boolean;
  } | null>(null);
  if (saved.current?.id !== id) {
    const dark = useThemeStore.getState().theme === "dark";
    const low = usePerfStore.getState().tier === "low";
    const first = saved.current === null;
    const base = !dark
      ? sliceVariants
      : isTravel()
        ? darkSliceVariants
        : low
          ? darkFadeVariants
          : darkSplitVariants;
    saved.current = { id, base, split: !first && base === darkSplitVariants };
  }
  const { base, split } = saved.current;

  // Before paint, while "wait" mode still has only the outgoing content
  // mounted: snapshot it into the split halves.
  useLayoutEffect(() => {
    if (split && !reducedMotion && contentRef.current) {
      playDarkSplit(contentRef.current);
    }
  }, [id, split, reducedMotion]);

  if (reducedMotion) {
    return <div key={id}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" custom={base}>
      <motion.div
        key={id}
        ref={contentRef}
        initial="initial"
        animate="enter"
        exit="exit"
        variants={WITH_SAVED_EXIT.get(base)}
        // Light's enter reads the light tokens, as before.
        custom={base === sliceVariants ? MOTION_TOKENS.light : undefined}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
