import { motion } from "framer-motion";
import { usePerfStore } from "@/store/usePerfStore";
import {
  MASK_BAR_COUNT,
  MASK_DURATION,
  MASK_EASE,
  MASK_STAGGER,
  MASK_TIMES,
} from "@/theme/motion";

// Mostly blue with a single red bar as punctuation, matching how the palette
// uses red everywhere else.
const BAR_COLOR = (i: number) =>
  i === 2 ? "bg-p3-red" : i % 2 === 0 ? "bg-p3-blue-deep" : "bg-p3-blue-dark";

/**
 * Light (Persona 3) tab wipe: the reference bars, unchanged, moved verbatim
 * out of MaskWipe, which owns the trigger and the container. Each blue bar
 * carries a 2px cyan glint on its leading edge (none on the red bar: cyan
 * only ever sits on blue), fading in as it moves and out as it leaves. The
 * low tier keeps the plain sweep. Remounted per sweep, so the tier is read
 * once.
 */
export function LightWipe() {
  const glint = usePerfStore.getState().tier !== "low";
  return (
    <>
      {Array.from({ length: MASK_BAR_COUNT }).map((_, i) => (
        <motion.span
          key={i}
          className={`absolute -top-1/4 h-[150%] ${BAR_COLOR(i)}`}
          style={{
            left: `${(i * 100) / MASK_BAR_COUNT}%`,
            width: `${100 / MASK_BAR_COUNT + 4}%`,
          }}
          // Travel is in vw, not %: a percentage translate resolves against
          // the bar's own width (~1/6 of the screen), so the bars would stop
          // a third of the way across and sit there covering the content.
          // skewX rides in the same transform because Framer Motion writes
          // `transform` wholesale and would drop a Tailwind skew class.
          // 180vw rather than just over 100: the bars are skewed and taller
          // than the viewport, so their horizontal reach reaches well past
          // their own width and a shorter travel leaves them grazing the
          // edge at rest. The midpoint stays at 0, so full coverage is
          // unaffected — only the entry and exit run slightly faster.
          initial={{ x: "-150vw", skewX: -12 }}
          animate={{ x: ["-150vw", "0vw", "150vw"], skewX: -12 }}
          transition={{
            duration: MASK_DURATION,
            times: MASK_TIMES,
            ease: [...MASK_EASE],
            delay: i * MASK_STAGGER,
          }}
        >
          {glint && i !== 2 && (
            <motion.span
              aria-hidden
              className="absolute inset-y-0 right-0 w-[2px] bg-highlight"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{
                duration: MASK_DURATION,
                times: [0, 0.15, 0.85, 1],
                delay: i * MASK_STAGGER,
              }}
            />
          )}
        </motion.span>
      ))}
    </>
  );
}
