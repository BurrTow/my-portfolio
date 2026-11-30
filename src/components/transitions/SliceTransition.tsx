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
  darkSliceVariants,
  darkSplitVariants,
} from "@/theme/darkMotion";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { isTravel } from "@/components/transitions/tabChangeKind";
// Side effect: plays the whole-screen split on dark nav tab changes.
import "@/components/transitions/darkSplit";

// The exiting child can't re-render, so its exit is resolved from
// AnimatePresence's `custom`: the variants saved at this tab change. Dark
// travel keeps the slash timing; a dark nav change pops in under darkSplit.ts's
// whole-screen split (cuts under its fade on the low tier).
// Every exit listed below is a plain object, never a resolver.
const savedExit = (base: Variants) => base.exit as TargetAndTransition;
const WITH_SAVED_EXIT = new Map(
  [sliceVariants, darkSliceVariants, darkSplitVariants, darkCutVariants].map(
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
  // Style saved once per tab change, read at the same moment MaskWipe saves
  // its own, so a toggle mid-transition can't mix dark and light animations.
  // Not subscribed: a toggle alone never re-renders this.
  const saved = useRef<{ id: string; base: Variants } | null>(null);
  if (saved.current?.id !== id) {
    const dark = useThemeStore.getState().theme === "dark";
    const low = usePerfStore.getState().tier === "low";
    const base = !dark
      ? sliceVariants
      : isTravel()
        ? darkSliceVariants
        : low
          ? darkCutVariants
          : darkSplitVariants;
    saved.current = { id, base };
  }
  const { base } = saved.current;

  if (reducedMotion) {
    return <div key={id}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" custom={base}>
      <motion.div
        key={id}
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
