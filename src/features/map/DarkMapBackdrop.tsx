import {
  animate,
  motion,
  useMotionValue,
  type AnimationPlaybackControls,
} from "framer-motion";
import { useEffect, useState } from "react";
import { BackgroundFX } from "@/components/layout/BackgroundFX";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import {
  DARK_COVER,
  DARK_SPIN_DEG,
  DARK_SPIN_EASE,
  DARK_SPIN_FADE_SEC,
  DARK_SPIN_SCALE,
  DARK_SPIN_SEC,
} from "@/theme/darkMotion";

/** Holds, then jumps at the end: a timed instant switch with no timer. */
const STEP = (p: number) => (p < 1 ? 0 : 1);

/**
 * Dark map background: the page's own BackgroundFX, drawn inside the opaque
 * map overlay (behind its UI) and spun between compositions. At 0deg it is
 * identical to the page behind the map, so the overlay appears without a
 * seam; at DARK_SPIN_DEG it is the map's composition. The real page
 * background never changes. BackgroundFX reads mapOpen, so this copy is as
 * frozen as the original once the spin settles.
 */
export function DarkMapBackdrop({
  phase,
}: {
  phase: "open" | "close" | "travel";
}) {
  const rotate = useMotionValue(0);
  const scale = useMotionValue(1);
  const opacity = useMotionValue(1);
  const reducedMotion = usePrefersReducedMotion();
  const [low] = useState(() => usePerfStore.getState().tier === "low");

  useEffect(() => {
    const to = phase === "open" ? DARK_SPIN_DEG : 0;
    if (reducedMotion) {
      rotate.set(to);
      scale.set(1);
      return;
    }
    let runs: AnimationPlaybackControls[];
    if (phase === "travel") {
      // Back to the page composition while the slash covers the screen.
      runs = [
        animate(rotate, 0, { duration: DARK_COVER, ease: STEP }),
        animate(scale, 1, { duration: DARK_COVER, ease: STEP }),
      ];
    } else if (low) {
      // Fade through near-black, switching at the darkest point.
      runs = [
        animate(opacity, [1, 0, 1], { duration: DARK_SPIN_FADE_SEC }),
        animate(rotate, to, { duration: DARK_SPIN_FADE_SEC / 2, ease: STEP }),
      ];
    } else {
      // From wherever it is, so Esc mid-spin turns straight back.
      runs = [
        animate(rotate, to, { duration: DARK_SPIN_SEC, ease: DARK_SPIN_EASE }),
        animate(scale, [scale.get(), DARK_SPIN_SCALE, 1], {
          duration: DARK_SPIN_SEC,
          ease: "easeInOut",
        }),
      ];
    }
    return () => runs.forEach((r) => r.stop());
  }, [phase, reducedMotion, low, rotate, scale, opacity]);

  return (
    // -z-10: above the overlay's own fill, under all of its content.
    <motion.div
      aria-hidden
      className="map-bg pointer-events-none absolute inset-0 -z-10"
      style={{ rotate, scale, opacity }}
    >
      <BackgroundFX />
    </motion.div>
  );
}
