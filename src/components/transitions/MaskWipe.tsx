import { useEffect, useRef, useState } from "react";
import { useUIStore } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { LightWipe } from "@/components/transitions/LightWipe";
import { DarkWipe } from "@/components/transitions/DarkWipe";
import { isTravel } from "@/components/transitions/tabChangeKind";

/**
 * Persona-style bar sweep played over a tab change: slanted bars rush across,
 * cover the screen at the midpoint, then clear. Content swaps underneath while
 * covered, so the switch reads as one deliberate motion instead of a fade.
 *
 * Bars animate transform only (translate + skew), never layout or clip-path,
 * so the sweep stays cheap even with the background animation running.
 *
 * This component owns the trigger and the container; the visuals are
 * LightWipe (frozen reference) or DarkWipe, picked once per wipe. Dark draws
 * panels only for travel from the map; a dark nav change is SliceTransition's
 * split instead.
 */
export function MaskWipe() {
  const navSeq = useUIStore((s) => s.navSeq);
  const reducedMotion = usePrefersReducedMotion();
  const [sweep, setSweep] = useState(0);
  // Theme and tier as they were when this wipe started, so a toggle
  // mid-flight cannot swap the visuals.
  const [style, setStyle] = useState({ dark: false, low: false, travel: false });
  // Compare against the last sequence rather than guarding on "first run":
  // under StrictMode the effect is invoked twice on mount, and a boolean guard
  // would burn itself on the first pass and fire a spurious sweep on the
  // second. navSeq starts at 0 and only moves on a real navigation, so mount
  // never triggers one.
  const lastSeq = useRef(navSeq);

  useEffect(() => {
    if (lastSeq.current === navSeq) return;
    lastSeq.current = navSeq;
    setStyle({
      dark: useThemeStore.getState().theme === "dark",
      low: usePerfStore.getState().tier === "low",
      travel: isTravel(),
    });
    setSweep((n) => n + 1);
  }, [navSeq]);

  if (reducedMotion || sweep === 0) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {/* Remounting on each sweep replays the one-shot keyframes. */}
      <div key={sweep} className="absolute inset-0">
        {!style.dark ? (
          <LightWipe />
        ) : style.travel ? (
          <DarkWipe low={style.low} />
        ) : null}
      </div>
    </div>
  );
}
