import { motion } from "framer-motion";
import {
  DARK_COVER,
  DARK_SLAM,
  DARK_STAGGER,
  DARK_SWEEP_IN,
  DARK_SWEEP_OUT,
} from "@/theme/darkMotion";

// Panels are 150% tall and skewed 12deg: ~10.6vh of shear at each edge.
const EDGE = "12vh";
// Full-width panels need 200vw of travel to clear a portrait screen at rest
// (light's narrow bars manage with 150vw).
const TRAVEL = 200;

// Literal colours, not theme tokens: the theme is read once per wipe, and a
// toggle mid-flight must not repaint these as the light palette.
const PANELS = [
  // Red #D6001C with a thin white leading edge: white never fills a panel.
  "bg-[#D6001C] border-r-4 border-[#F5F5F0]",
  // Near-black #0E0E10, drawn over the red one.
  "bg-[#0E0E10]",
];

/**
 * Dark (Persona 5) tab wipe: two full-width panels slam across in turn and
 * leave at once, so the screen is fully covered only as each one passes
 * (~25ms on desktop). The last panel lands on the shared cover point. Low
 * tier draws the red panel alone. MaskWipe owns the trigger and container.
 */
export function DarkWipe({ low }: { low: boolean }) {
  const panels = PANELS.slice(0, low ? 1 : 2);
  return (
    <>
      {panels.map((className, i) => (
        <motion.span
          key={i}
          className={`absolute -top-1/4 h-[150%] ${className}`}
          style={{ left: `-${EDGE}`, width: `calc(100% + 2 * ${EDGE})` }}
          initial={{ x: `-${TRAVEL}vw`, skewX: -12 }}
          animate={{ x: [`-${TRAVEL}vw`, "0vw", `${TRAVEL}vw`], skewX: -12 }}
          transition={{
            duration: DARK_SWEEP_IN + DARK_SWEEP_OUT,
            times: [0, DARK_SWEEP_IN / (DARK_SWEEP_IN + DARK_SWEEP_OUT), 1],
            ease: [DARK_SLAM, DARK_SLAM],
            // Each panel reaches 0 one stagger before the next; the last at
            // the cover point.
            delay:
              DARK_COVER - DARK_SWEEP_IN - (panels.length - 1 - i) * DARK_STAGGER,
          }}
        />
      ))}
    </>
  );
}
