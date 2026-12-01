import { animate, type AnimationPlaybackControls } from "framer-motion";
import { LIGHT_RIPPLE_SEC } from "@/theme/lightMotion";

const BLUE = "#1269cc";
const CYAN = "#51eefc";
const MUTED_BLUE = "#6d9ac7";
const CENTRED = "position:absolute;left:50%;top:50%;";
/** The wave's spread: decelerating, no overshoot. */
const SPREAD: [number, number, number, number] = [0.33, 1, 0.68, 1];

/**
 * An original irregular wave outline: 9 points whose radius swells and dips
 * unevenly (in the -100..100 viewBox), joined into one smooth closed curve
 * (Catmull-Rom as cubic Bezier). Static: the irregularity flows because the
 * whole shape turns and stretches slightly as it spreads, never by morphing.
 * [angle deg, radius].
 */
const WAVE_POINTS: [number, number][] = [
  [0, 94],
  [38, 99],
  [83, 86],
  [121, 96],
  [163, 89],
  [201, 98],
  [244, 84],
  [283, 95],
  [322, 88],
];

function wavePath(k: number) {
  const pts = WAVE_POINTS.map(([deg, r]) => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * r * k, -Math.cos(a) * r * k];
  });
  const n = pts.length;
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d} Z`;
}
const CREST = wavePath(1);
const GLINT = wavePath(0.965);

/**
 * The wave front, all on the irregular outline: a wide pale-blue band that
 * scales with the wave (so it widens as it spreads, as water does), a thin
 * cyan glint just inside, and a crisp blue crest on top that stays thin and
 * keeps it legible on the pale page. Outlines only, never a solid or dark
 * fill, so no frame darkens or blanks the screen.
 */
const wave = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220" style="${CENTRED}width:66vmax;height:66vmax;margin:-33vmax 0 0 -33vmax;opacity:0"><path d="${CREST}" fill="none" stroke="${MUTED_BLUE}" stroke-opacity="0.3" stroke-width="9" stroke-linejoin="round"/><path d="${GLINT}" fill="none" stroke="${CYAN}" stroke-opacity="0.7" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="${CREST}" fill="none" stroke="${BLUE}" stroke-opacity="0.75" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;

/**
 * Light map, open, close and travel alike: one slow, irregular wave spreads
 * from the screen centre past the edges, fast at first and settling as it
 * goes, on the smooth light ease (no overshoot), turning ~10deg and
 * stretching slightly unevenly so its outline flows like water. One fixed layer above
 * everything, transform and opacity only, removed when it ends. Returns a
 * cancel for a wave cut short.
 *
 * Timeline, ms: 0-30 a small drop appears at the centre; 30-385 it opens
 * out at full strength; 385-700 it eases out past the screen edges. The map surfaces 100-350 on
 * open (lightMapScreenVariants) and sinks away 0-180 on close.
 */
export function playLightRipple(open: boolean) {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText =
    "position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none";
  // Built only from the constants above, never from user content.
  layer.innerHTML = wave();
  document.body.append(layer);
  const el = layer.firstElementChild as SVGSVGElement;
  el.style.willChange = "transform, opacity";

  // A gentler decelerating curve than the light token's: that one covers
  // ~40% of the growth in the first 70ms, so the wave was already large by
  // the time it showed. Still settles with no overshoot.
  const timing = { duration: LIGHT_RIPPLE_SEC, ease: SPREAD };
  const runs: AnimationPlaybackControls[] = [
    // Starts as a small drop at the centre.
    animate(el, { scale: [open ? 0.04 : 0.08, 2.8], rotate: [0, 10] }, timing),
    // Opacity starts at 0 and is full within ~30ms, while the wave is small;
    // it holds, then eases out.
    animate(
      el,
      { opacity: [0, 1, 0.9, 0] },
      { duration: LIGHT_RIPPLE_SEC, times: [0, 0.04, 0.55, 1], ease: "linear" },
    ),
    // The liquid wobble: width and height breathe slightly out of step.
    animate(
      el,
      { scaleX: [1, 1.03, 0.98, 1.01, 1], scaleY: [1, 0.97, 1.02, 0.99, 1] },
      { duration: LIGHT_RIPPLE_SEC, ease: "easeInOut" },
    ),
  ];
  Promise.all(runs).then(() => layer.remove());
  return () => {
    runs.forEach((r) => r.stop());
    layer.remove();
  };
}
