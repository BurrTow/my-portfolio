import { useEffect, useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useUIStore, type TabId } from "@/store/useUIStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { isCompact } from "@/components/transitions/darkCards";
import { watchLightMove } from "@/components/transitions/lightFlip";

/** Light only: the tarot card's numeral for each section. */
export const TAROT_NUMERALS: Record<TabId, string> = {
  projects: "I",
  certificates: "II",
  repos: "III",
  resume: "IV",
  about: "V",
};

/** Parallax toward the cursor, px: the rules, and the ornaments on top of them. */
const RULE_SHIFT = 1.5;
const ORNAMENT_SHIFT = 1.5;
/** The shimmer: band length, and how near (px) the cursor must be to light a line. */
const BAND = 240;
const REACH = 140;
/** The numeral's idle drift: px each way, seconds each way. */
const FLOAT = [1.5, 3.2];

const { stiffness, damping, mass } = MOTION_TOKENS.light.spring as {
  stiffness: number;
  damping: number;
  mass: number;
};
const SPRING = { stiffness, damping, mass };
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

type Box = { w: number; h: number; left: number; pageTop: number };
/**
 * How lit a line is: 1 with the cursor on it, fading out REACH px away, and
 * 0 while the cursor is off the page. `d`: the cursor's distance to the
 * line, from its position in the frame and the frame's size.
 */
function useLit(
  fx: MotionValue<number>,
  fy: MotionValue<number>,
  glow: MotionValue<number>,
  box: { current: Box },
  d: (x: number, y: number, w: number, h: number) => number,
) {
  return useTransform([fx, fy, glow], ([x, y, g]: number[]) => {
    const { w, h } = box.current;
    return g * Math.max(0, 1 - d(x, y, w, h) / REACH);
  });
}

/**
 * One corner piece, drawn for the top-left and mirrored for the others
 * (index.css): a pale plate over the rules' square corner, the outer rule
 * stepping in, the inner one curling round a small diamond. Its lines stop
 * 3px short of the rules, an inlay, so the parallax never shows a kink.
 * The foil copy (a cyan core on the blue lines) lights as the cursor nears.
 */
function Corner({ foil }: { foil: MotionValue<number> }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <rect width="16" height="16" fill="#f7fbff" stroke="none" />
      <path d="M1 13V8H3.5V3.5H8V1H13" strokeWidth="2" />
      <path d="M7.5 13V11.5A4 4 0 0 1 11.5 7.5H13" strokeWidth="1" />
      <path d="M12 9.75L14.25 12L12 14.25L9.75 12Z" fill="currentColor" stroke="none" />
      <motion.g style={{ opacity: foil }} stroke="#51eefc">
        <path d="M1 13V8H3.5V3.5H8V1H13" strokeWidth="0.75" />
        <path d="M12 11L13 12L12 13L11 12Z" fill="#51eefc" stroke="none" />
      </motion.g>
    </svg>
  );
}

/**
 * Light only: the tarot card behind the tab content. Absolutely placed
 * --card-bleed past the tab panel and under its content (z -1), so the layout
 * never moves and content cards paint over it. A double rule, ornamental
 * corners, the section's numeral in a cartouche breaking the top rule and a
 * small ornament breaking the bottom one; below 768px only the double rule
 * and the cartouche (index.css). Decorative.
 *
 * Desktop mouse at the high tier, the frame alone comes alive; the content
 * never moves:
 *   shimmer: a soft cyan band slides along the outer rule's strips with the
 *            cursor, lit by how near it is, and each ornament's foil copy
 *            lights as the cursor nears; both on the lines only
 *   parallax: the rules shift up to 1.5px toward the cursor, the ornaments
 *            up to 3px
 *   float:   the numeral drifts 1.5px up and down over ~6.4s, the only idle
 *            motion
 * One passive pointermove listener (mouse only) writes MotionValues that one
 * light spring smooths; no React state per move; the frame's box is measured
 * on resize only. Back to rest smoothly on pointerleave and window blur.
 * Held still while the map is open, while a tab change moves the card
 * (lightFlip.ts) and while the tab is hidden. Static on touch, below 768px,
 * on the mid and low tiers and with reduced motion.
 */
export function TarotFrame({ id }: { id: string }) {
  const frame = useRef<HTMLDivElement>(null);
  /** The frame's border box: size, left edge, and top in page coordinates. */
  const box = useRef<Box>({ w: 0, h: 0, left: 0, pageTop: 0 });

  // Cursor offset for the parallax, -1..1; cursor position in the frame, px;
  // whether the cursor is over the page at all.
  const nx = useSpring(0, SPRING);
  const ny = useSpring(0, SPRING);
  const fx = useSpring(0, SPRING);
  const fy = useSpring(0, SPRING);
  const glow = useSpring(0, SPRING);
  const floatY = useMotionValue(0);

  const ruleX = useTransform(nx, (v) => v * RULE_SHIFT);
  const ruleY = useTransform(ny, (v) => v * RULE_SHIFT);
  const ornX = useTransform(nx, (v) => v * ORNAMENT_SHIFT);
  const ornY = useTransform(ny, (v) => v * ORNAMENT_SHIFT);
  const bandX = useTransform(fx, (v) => v - BAND / 2);
  const bandY = useTransform(fy, (v) => v - BAND / 2);
  const top = useLit(fx, fy, glow, box, (_, y) => Math.abs(y));
  const bottom = useLit(fx, fy, glow, box, (_, y, __, h) => Math.abs(y - h));
  const left = useLit(fx, fy, glow, box, (x) => Math.abs(x));
  const right = useLit(fx, fy, glow, box, (x, _, w) => Math.abs(x - w));
  const tl = useLit(fx, fy, glow, box, (x, y) => Math.hypot(x - 8, y - 8));
  const tr = useLit(fx, fy, glow, box, (x, y, w) => Math.hypot(x - w + 8, y - 8));
  const bl = useLit(fx, fy, glow, box, (x, y, _, h) => Math.hypot(x - 8, y - h + 8));
  const br = useLit(fx, fy, glow, box, (x, y, w, h) => Math.hypot(x - w + 8, y - h + 8));
  const numeral = useLit(fx, fy, glow, box, (x, y, w) => Math.hypot(x - w / 2, y));
  const foot = useLit(fx, fy, glow, box, (x, y, w, h) => Math.hypot(x - w / 2, y - h));

  const tier = usePerfStore((s) => s.tier);
  const reducedMotion = usePrefersReducedMotion();
  const live = tier === "high" && !reducedMotion;

  useEffect(() => {
    const el = frame.current;
    if (!live || !el || isCompact()) return;

    const measure = () => {
      const r = el.getBoundingClientRect();
      box.current = { w: r.width, h: r.height, left: r.left, pageTop: r.top + window.scrollY };
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);

    const float = animate(floatY, [-FLOAT[0], FLOAT[0]], {
      duration: FLOAT[1],
      repeat: Infinity,
      repeatType: "mirror",
      ease: "easeInOut",
    });
    let mapOpen = useUIStore.getState().mapOpen;
    let moving = false;
    let paused = false;
    const update = () => {
      paused = mapOpen || moving || document.visibilityState === "hidden";
      if (paused) float.pause();
      else float.play();
    };
    update();

    const rest = () => {
      nx.set(0);
      ny.set(0);
      glow.set(0);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || paused) return;
      const { w, left, pageTop } = box.current;
      const x = e.clientX - left;
      fx.set(x);
      fy.set(e.clientY - (pageTop - window.scrollY));
      nx.set(clamp((x - w / 2) / (w / 2)));
      ny.set(clamp((e.clientY - window.innerHeight / 2) / (window.innerHeight / 2)));
      glow.set(1);
    };
    const unwatchMap = useUIStore.subscribe((s) => {
      mapOpen = s.mapOpen;
      update();
    });
    const unwatchMove = watchLightMove((m) => {
      moving = m;
      update();
    });

    const opts = { passive: true } as const;
    const html = document.documentElement;
    window.addEventListener("pointermove", onMove, opts);
    html.addEventListener("pointerleave", rest, opts);
    window.addEventListener("blur", rest, opts);
    document.addEventListener("visibilitychange", update, opts);
    return () => {
      watch.disconnect();
      unwatchMap();
      unwatchMove();
      window.removeEventListener("pointermove", onMove);
      html.removeEventListener("pointerleave", rest);
      window.removeEventListener("blur", rest);
      document.removeEventListener("visibilitychange", update);
      float.stop();
      floatY.set(0);
      rest();
    };
  }, [live, nx, ny, fx, fy, glow, floatY]);

  return (
    <motion.div ref={frame} className="tarot-frame" aria-hidden="true" style={{ x: ruleX, y: ruleY }}>
      <span className="tarot-shine tarot-shine-t">
        <motion.span style={{ x: bandX, opacity: top }} />
      </span>
      <span className="tarot-shine tarot-shine-b">
        <motion.span style={{ x: bandX, opacity: bottom }} />
      </span>
      <span className="tarot-shine tarot-shine-l">
        <motion.span style={{ y: bandY, opacity: left }} />
      </span>
      <span className="tarot-shine tarot-shine-r">
        <motion.span style={{ y: bandY, opacity: right }} />
      </span>
      <motion.span className="tarot-corner tarot-tl" style={{ x: ornX, y: ornY }}>
        <Corner foil={tl} />
      </motion.span>
      <motion.span className="tarot-corner tarot-tr" style={{ x: ornX, y: ornY }}>
        <Corner foil={tr} />
      </motion.span>
      <motion.span className="tarot-corner tarot-bl" style={{ x: ornX, y: ornY }}>
        <Corner foil={bl} />
      </motion.span>
      <motion.span className="tarot-corner tarot-br" style={{ x: ornX, y: ornY }}>
        <Corner foil={br} />
      </motion.span>
      <motion.span className="tarot-numeral font-display" style={{ x: ornX, y: ornY }}>
        <motion.span className="tarot-float" style={{ y: floatY }}>
          <svg viewBox="0 0 56 20" preserveAspectRatio="none">
            <path d="M8 1H48L55 10L48 19H8L1 10Z" fill="#f7fbff" stroke="#1269cc" strokeWidth="1.5" />
            <path d="M10 4H46L50.5 10L46 16H10L5.5 10Z" fill="none" stroke="#6d9ac7" strokeWidth="1" />
            <motion.path
              d="M8 1H48L55 10L48 19H8L1 10Z"
              fill="none"
              stroke="#51eefc"
              strokeWidth="0.6"
              style={{ opacity: numeral }}
            />
          </svg>
          <span>{TAROT_NUMERALS[id as TabId]}</span>
        </motion.span>
      </motion.span>
      <motion.span className="tarot-foot" style={{ x: ornX, y: ornY }}>
        <svg viewBox="0 0 40 10" fill="currentColor">
          <rect width="40" height="10" fill="#f7fbff" />
          <path d="M2 5H14M26 5H38" stroke="currentColor" strokeWidth="1" />
          <path d="M20 1.5L23.5 5L20 8.5L16.5 5Z" />
          <motion.path d="M20 3.25L21.75 5L20 6.75L18.25 5Z" fill="#51eefc" style={{ opacity: foot }} />
        </svg>
      </motion.span>
    </motion.div>
  );
}
