import { useEffect, useRef, useState } from "react";
import { useUIStore } from "@/store/useUIStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/**
 * The tab-change overlay's trigger and container, over everything (z 40).
 * It draws nothing now: the old light bar sweep (LightWipe) is removed, and
 * both themes have their own transitions (dark: the card pull, darkCards.ts,
 * and the spin, darkSpin.ts; light: the flip, splash, fade and the sweep
 * behind the card, lightFlip.ts, and the map ripple, lightRipple.ts). Kept
 * until it is taken out of App.tsx.
 */
export function MaskWipe() {
  const navSeq = useUIStore((s) => s.navSeq);
  const reducedMotion = usePrefersReducedMotion();
  const [sweep, setSweep] = useState(0);
  // Compare against the last sequence rather than guarding on "first run":
  // under StrictMode the effect is invoked twice on mount, and a boolean guard
  // would burn itself on the first pass and fire a spurious sweep on the
  // second. navSeq starts at 0 and only moves on a real navigation, so mount
  // never triggers one.
  const lastSeq = useRef(navSeq);

  useEffect(() => {
    if (lastSeq.current === navSeq) return;
    lastSeq.current = navSeq;
    setSweep((n) => n + 1);
  }, [navSeq]);

  if (reducedMotion || sweep === 0) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <div key={sweep} className="absolute inset-0" />
    </div>
  );
}
