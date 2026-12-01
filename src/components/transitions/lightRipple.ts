import { animate, type AnimationPlaybackControls } from "framer-motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { LIGHT_RIPPLE_SEC, LIGHT_RIPPLE_STAGGER } from "@/theme/lightMotion";

const CYAN = "#51eefc";
const WHITE = "#ffffff";
const MUTED_BLUE = "#6d9ac7";
const CENTRED = "position:absolute;left:50%;top:50%;";

/**
 * One soft ring: a faint pale-blue band under a thin cyan or white line,
 * both non-scaling so they stay thin while the ring grows. Outlines only,
 * never a filled shape, so no frame darkens or blanks the screen.
 */
const ring = (line: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" style="${CENTRED}width:60vmax;height:60vmax;margin:-30vmax 0 0 -30vmax;opacity:0"><circle r="90" fill="none" stroke="${MUTED_BLUE}" stroke-opacity="0.3" stroke-width="12" vector-effect="non-scaling-stroke"/><circle r="90" fill="none" stroke="${line}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;

/**
 * Light map: rings expand from the screen centre like a drop into water.
 * Opening sends `rings` of them (3 on a desktop at the high tier, 2 on
 * medium and phones), 70ms apart; closing and travel send one as the page
 * surfaces. Each grows from 0.2 to past the screen edges and fades, on the
 * smooth light ease (no overshoot). One fixed layer above everything,
 * transform and opacity only, removed when the last ring ends (~500ms at
 * most). Returns a cancel for a ripple cut short.
 *
 * Timeline (open, 3 rings), ms: rings at 0-360, 70-430, 140-500; the map
 * surfaces 100-350 (lightMapScreenVariants). Close and travel: one ring
 * 0-360 while the map sinks away 0-180.
 */
export function playLightRipple(open: boolean, rings: number) {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText =
    "position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  const runs: AnimationPlaybackControls[] = [];
  for (let i = 0; i < (open ? rings : 1); i++) {
    // Built only from the constants above, never from user content.
    layer.insertAdjacentHTML("beforeend", ring(i % 2 ? WHITE : CYAN));
    const el = layer.lastElementChild as HTMLElement;
    el.style.willChange = "transform, opacity";
    runs.push(
      animate(
        el,
        // Opacity starts at 0: a delayed animation holds its first frame.
        { scale: [open ? 0.2 : 0.3, 2.8], opacity: [0, 0.9, 0] },
        {
          delay: i * LIGHT_RIPPLE_STAGGER,
          duration: LIGHT_RIPPLE_SEC,
          times: [0, 0.15, 1],
          ease: MOTION_TOKENS.light.ease,
        },
      ),
    );
  }
  Promise.all(runs).then(() => layer.remove());
  return () => {
    runs.forEach((r) => r.stop());
    layer.remove();
  };
}
