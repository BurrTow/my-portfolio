import type { Transition } from "framer-motion";
import { useThemeStore, type Theme } from "@/store/useThemeStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/**
 * Per-theme motion feel: same things animate at the same moments, only the
 * easing and timing differ. Light (Persona 3) glides, no overshoot; dark
 * (Persona 5) starts fast and overshoots slightly before settling.
 *
 * MIRRORED in src/index.css (--motion-ease, --motion-ease-exit,
 * --motion-fast/base/slow), which CSS hovers read. Change both together; in
 * dev a mismatch logs a warning.
 */
export interface MotionTokens {
  /** Enter (hover-in, focus-in): may overshoot. */
  ease: readonly [number, number, number, number];
  /** Return to rest: never overshoots, so nothing tips past its rest value. */
  easeExit: readonly [number, number, number, number];
  spring: Transition;
  /** Seconds. */
  duration: { fast: number; base: number; slow: number };
}

export const MOTION_TOKENS: Record<Theme, MotionTokens> = {
  light: {
    ease: [0.22, 1, 0.36, 1],
    easeExit: [0.22, 1, 0.36, 1],
    // Damping ratio ~1.0: critically damped, no overshoot.
    spring: { type: "spring", stiffness: 300, damping: 35, mass: 1 },
    duration: { fast: 0.2, base: 0.3, slow: 0.45 },
  },
  dark: {
    ease: [0.34, 1.56, 0.64, 1],
    easeExit: [0.22, 1, 0.36, 1],
    // Damping ratio ~0.64: one small overshoot, then settles.
    spring: { type: "spring", stiffness: 520, damping: 26, mass: 0.8 },
    duration: { fast: 0.15, base: 0.22, slow: 0.35 },
  },
};

/** Reduced motion: nothing travels; callers may still cross-fade. */
const REDUCED: MotionTokens = {
  ease: MOTION_TOKENS.light.ease,
  easeExit: MOTION_TOKENS.light.easeExit,
  spring: { duration: 0 },
  duration: { fast: 0, base: 0, slow: 0 },
};

export function useMotionTokens(): MotionTokens {
  const theme = useThemeStore((s) => s.theme);
  const reduced = usePrefersReducedMotion();
  return reduced ? REDUCED : MOTION_TOKENS[theme];
}

// Dev-only drift check between these tokens and their CSS mirror.
if (import.meta.env.DEV && typeof window !== "undefined") {
  const norm = (s: string) => s.replace(/\s+/g, "");
  const check = (theme: Theme) => {
    const css = getComputedStyle(document.documentElement);
    const t = MOTION_TOKENS[theme];
    const expected: Record<string, string> = {
      "--motion-ease": `cubic-bezier(${t.ease.join(",")})`,
      "--motion-ease-exit": `cubic-bezier(${t.easeExit.join(",")})`,
      "--motion-fast": `${t.duration.fast * 1000}ms`,
      "--motion-base": `${t.duration.base * 1000}ms`,
      "--motion-slow": `${t.duration.slow * 1000}ms`,
    };
    for (const [name, want] of Object.entries(expected)) {
      const got = norm(css.getPropertyValue(name));
      if (got !== norm(want))
        console.warn(
          `[motion tokens] ${theme} ${name}: CSS "${got}" ≠ TS "${want}" (src/index.css vs src/theme/motionTokens.ts)`,
        );
    }
  };
  // Deferred: main.tsx imports index.css after App, so the stylesheet is not
  // in yet when this module evaluates.
  setTimeout(() => check(useThemeStore.getState().theme), 0);
  const unsubscribe = useThemeStore.subscribe((s) => check(s.theme));
  import.meta.hot?.dispose(unsubscribe);
}
