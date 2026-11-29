import { AnimatePresence, motion, type Variant, type Variants } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { sliceVariants } from "@/theme/motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { darkSliceVariants } from "@/theme/darkMotion";
import { useThemeStore } from "@/store/useThemeStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

// The exiting child can't re-render, so its exit is resolved from
// AnimatePresence's `custom`: the theme saved at this tab change.
const exitFor = (dark: boolean) =>
  (dark ? darkSliceVariants : sliceVariants).exit as Variant;
const LIGHT: Variants = { ...sliceVariants, exit: exitFor };
const DARK: Variants = { ...darkSliceVariants, exit: exitFor };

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
  // Theme saved once per tab change, read at the same moment MaskWipe saves
  // its own, so a toggle mid-transition can't mix dark and light animations.
  // Not subscribed: a toggle alone never re-renders this.
  const saved = useRef<{ id: string; dark: boolean } | null>(null);
  if (saved.current?.id !== id) {
    saved.current = { id, dark: useThemeStore.getState().theme === "dark" };
  }
  const { dark } = saved.current;

  if (reducedMotion) {
    return <div key={id}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" custom={dark}>
      <motion.div
        key={id}
        initial="initial"
        animate="enter"
        exit="exit"
        variants={dark ? DARK : LIGHT}
        // Light's enter reads the light tokens, as before.
        custom={dark ? undefined : MOTION_TOKENS.light}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
