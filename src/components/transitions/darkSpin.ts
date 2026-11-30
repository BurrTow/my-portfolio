import { animate, type AnimationPlaybackControls } from "framer-motion";
import { useUIStore } from "@/store/useUIStore";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { DARK_SPIN_SWAP } from "@/theme/darkMotion";

const OFF_WHITE = "#F5F5F0";
const NEAR_BLACK = "#0E0E10";
const RED = "#D6001C";

/**
 * Blade fill. "linear": off-white on the leading edge (the side facing the
 * spin) to near-black on the trailing edge, like a blade. "radial": bright
 * centre, dark tips. Static either way; only the shapes move.
 */
const BLADE_GRADIENT: "linear" | "radial" = "linear";

/**
 * Original uneven starburst: seven crossed kite-shaped blades of different
 * lengths around an open centre, in a -100..100 viewBox. Each blade points up
 * and is rotated into place, so its gradient's left/right is its trailing/
 * leading edge. [angle, base radius, widest radius, half-width, tip, tip x].
 */
const BLADES: [number, number, number, number, number, number][] = [
  [0, 20, 52, 16, 100, 6],
  [47, 24, 48, 11, 74, -4],
  [101, 18, 55, 15, 93, 5],
  [149, 26, 46, 10, 66, -3],
  [198, 20, 54, 15, 97, 4],
  [244, 25, 48, 11, 71, -4],
  [301, 21, 52, 13, 86, 3],
];

/**
 * Timeline, ms from the start (DARK_SPIN_SWAP, 200ms, is inside the hold):
 *   0-60     burst winds back 10deg (anticipation)
 *   60-200   whips 200deg the other way and grows to its peak; squashes at
 *            top speed (~120ms); streaks flash 95-225; shards fly 80-348
 *   200-225  impact hold at peak size: the scene swaps here
 *   225-440  exits: keeps turning and growing while it fades (to 30% by 275)
 *   50-490   echo: the same motion 50ms behind, 12deg back, outline only
 * Every layer together, rasterised at every 5ms on 1920x1080 and 390x844:
 * silhouette never above ~26% of the viewport; times opacity it peaks at
 * ~17-20% at the swap, within 90% of that for ~75-80ms (docs/architecture.md).
 */
const T = [0, 60, 200, 225, 440].map((ms) => ms / 440);
const BURST_SEC = 0.44;
const ECHO_DELAY = 0.05;
const ECHO_LAG_DEG = 12;
const SQUASH_T = [0, 80, 120, 200, 440].map((ms) => ms / 440);
const FADE_T = [0, 40, 200, 225, 275, 440].map((ms) => ms / 440);
const WIND_BACK: [number, number, number, number] = [0, 0, 0.58, 1];
const WHIP: [number, number, number, number] = [0.7, 0, 0.3, 1];
const EXIT: [number, number, number, number] = [0.4, 0, 1, 1];

/** Five shards [angle, colour]; they fly outward, curving with the spin. */
const SHARDS: [number, string][] = [
  [20, OFF_WHITE],
  [95, RED],
  [170, OFF_WHITE],
  [245, RED],
  [315, OFF_WHITE],
];
/** Four streaks [angle, colour], tangent to the spin at its fastest. */
const STREAKS: [number, string][] = [
  [35, OFF_WHITE],
  [125, NEAR_BLACK],
  [215, OFF_WHITE],
  [300, NEAR_BLACK],
];

let instance = 0;

// Whether the latest map open came from the visitor (Map button, click or
// keyboard). Page load opens it before introDone is set, both on the intro's
// hand-off and on a returning visitor's skip, so those open without a spin.
let userOpenedMap = false;
const unsubscribe = useUIStore.subscribe((s, prev) => {
  if (s.mapOpen && !prev.mapOpen) userOpenedMap = prev.introDone;
});
import.meta.hot?.dispose(unsubscribe);
export const mapOpenedByUser = () => userOpenedMap;

const CENTRED = "position:absolute;left:50%;top:50%;";

/** The framed-gradient burst, or (echo) a thin outline of the same shape. */
function starburst(clockwise: boolean, echo: boolean) {
  const id = `dark-spin-fill-${++instance}`;
  // Leading edge: right for a clockwise turn, left for counter-clockwise.
  const [lead, trail] = clockwise ? ["1", "0"] : ["0", "1"];
  const fill =
    BLADE_GRADIENT === "linear"
      ? `<linearGradient id="${id}" x1="${lead}" y1="0" x2="${trail}" y2="0"><stop offset="0" stop-color="${OFF_WHITE}"/><stop offset="1" stop-color="${NEAR_BLACK}"/></linearGradient>`
      : `<radialGradient id="${id}" cx="0.5" cy="1" r="1"><stop offset="0" stop-color="${OFF_WHITE}"/><stop offset="1" stop-color="${NEAR_BLACK}"/></radialGradient>`;
  const side = clockwise ? 1 : -1;
  const blades = BLADES.map(([angle, r0, rm, w, tip, tx], i) => {
    const d = `M0 ${-r0} L${w} ${-rm} L${tx} ${-tip} L${-w} ${-rm} Z`;
    if (echo) {
      return `<path transform="rotate(${angle})" d="${d}" fill="none" stroke="${OFF_WHITE}" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`;
    }
    // Red accent on the longest blade's leading edge only.
    const accent =
      i === 0
        ? `<path d="M${side * w * 0.35} ${-r0 - 8} L${side * w * 0.8} ${-rm + 6}" stroke="${RED}" stroke-width="2" vector-effect="non-scaling-stroke"/>`
        : "";
    // Thin near-black outer edge under an off-white frame. non-scaling-stroke
    // keeps them in CSS px at the base size; the CSS scale still multiplies
    // them, so these land at ~3px and ~4.4px at the peak (scale 1.35).
    return `<g transform="rotate(${angle})"><path d="${d}" fill="none" stroke="${NEAR_BLACK}" stroke-width="3.3" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/><path d="${d}" fill="url(#${id})" stroke="${OFF_WHITE}" stroke-width="2.2" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/>${accent}</g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" style="${CENTRED}width:60vmax;height:60vmax;margin:-30vmax 0 0 -30vmax"><defs>${echo ? "" : fill}</defs>${blades}</svg>`;
}

function shard(colour: string) {
  const frame = colour === RED ? OFF_WHITE : NEAR_BLACK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 20 20" style="${CENTRED}width:3vmax;height:3vmax;margin:-1.5vmax 0 0 -1.5vmax"><path d="M-2 -9 L8 4 L-6 7 Z" fill="${colour}" stroke="${NEAR_BLACK}" stroke-width="3" vector-effect="non-scaling-stroke"/><path d="M-2 -9 L8 4 L-6 7 Z" fill="${colour}" stroke="${frame}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

/** The burst's motion; the echo replays it ECHO_DELAY later, ECHO_LAG_DEG back. */
function spinBurst(el: Element, turn: number, lag: number, peak: number, delay: number) {
  const rotate = [0, -10, 190, 190, 255].map((deg) => turn * deg - lag);
  return [
    animate(
      el,
      { rotate, scale: [0.33, 0.36, 1.35, 1.35, 1.8] },
      { duration: BURST_SEC, delay, times: T, ease: [WIND_BACK, WHIP, "linear", EXIT] },
    ),
    // Squash at top speed, settled before the hit.
    animate(
      el,
      { scaleX: [1, 1, 1.06, 1, 1], scaleY: [1, 1, 0.95, 1, 1] },
      { duration: BURST_SEC, delay, times: SQUASH_T, ease: "easeInOut" },
    ),
    animate(
      el,
      { opacity: [0, peak, peak, peak, 0.3 * peak, 0] },
      { duration: BURST_SEC, delay, times: FADE_T, ease: "linear" },
    ),
  ];
}

/**
 * Dark map open (clockwise), close and travel (counter-clockwise): a framed
 * starburst winds back, whips round as it grows, holds at its peak while the
 * caller swaps the scene (DARK_SPIN_SWAP), and leaves. On the high tier an
 * outline echo, five shards and four streaks layer over it (11 elements); the
 * medium tier draws the burst alone. One fixed layer above everything,
 * transform and opacity only, removed when the last layer ends (~490ms).
 * Returns a cancel for a spin cut short (Esc during the open spin).
 */
export function playDarkSpin(clockwise: boolean, layered: boolean) {
  const turn = clockwise ? 1 : -1;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText =
    "position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none";
  // Built only from the constants above, never from user content.
  layer.innerHTML =
    (layered ? starburst(clockwise, true) : "") + starburst(clockwise, false);
  document.body.append(layer);
  const [echo, burst] = layered
    ? (Array.from(layer.children) as HTMLElement[])
    : [null, layer.firstElementChild as HTMLElement];

  const runs: AnimationPlaybackControls[] = spinBurst(burst, turn, 0, 1, 0);

  if (echo) {
    runs.push(...spinBurst(echo, turn, turn * ECHO_LAG_DEG, 0.6, ECHO_DELAY));

    SHARDS.forEach(([angle, colour], i) => {
      layer.insertAdjacentHTML("beforeend", shard(colour));
      const el = layer.lastElementChild as HTMLElement;
      // Out from the centre along an arc that bends with the spin.
      const at = (p: number) => {
        const a = ((angle + turn * 50 * p) * Math.PI) / 180;
        const r = 3 + 39 * (1 - (1 - p) ** 2);
        return [`${(Math.sin(a) * r).toFixed(2)}vmax`, `${(-Math.cos(a) * r).toFixed(2)}vmax`];
      };
      const path = [0, 1 / 3, 2 / 3, 1].map(at);
      runs.push(
        animate(
          el,
          {
            x: path.map(([x]) => x),
            y: path.map(([, y]) => y),
            rotate: [angle, angle + turn * 180],
            scale: [0.6, 1, 0.8],
            opacity: [0, 1, 0],
          },
          { duration: 0.22, delay: 0.08 + i * 0.012, ease: "easeOut" },
        ),
      );
    });

    STREAKS.forEach(([angle, colour], i) => {
      // Outer: static placement on the circle, pointing along the spin.
      // Inner: the streak itself, stretched forward from its trailing end.
      const outer = document.createElement("div");
      outer.style.cssText = `${CENTRED}width:0;height:0;transform:rotate(${angle}deg) translateY(-18vmax)`;
      const inner = document.createElement("div");
      inner.style.cssText = `position:absolute;top:-0.225vmax;${clockwise ? "left:0" : "right:0"};width:30vmax;height:0.45vmax;background:${colour};transform-origin:${clockwise ? "0" : "100%"} 50%;opacity:0`;
      outer.append(inner);
      layer.append(outer);
      runs.push(
        animate(
          inner,
          { scaleX: [0, 1, 1], opacity: [0, 1, 0] },
          { duration: 0.09, delay: 0.095 + i * 0.01, times: [0, 0.4, 1], ease: "easeOut" },
        ),
      );
    });
  }

  // will-change only for the life of the spin: the layer goes when it ends.
  layer.querySelectorAll<HTMLElement | SVGElement>("svg, div").forEach((el) => {
    el.style.willChange = "transform, opacity";
  });
  Promise.all(runs).then(() => layer.remove());
  return () => {
    runs.forEach((r) => r.stop());
    layer.remove();
  };
}

/**
 * The map UI's choreography around the spin, found by position (header,
 * the list's destinations, the detail card, the map, the controls bar), so
 * MapScreen's markup stays as it is. "in": assembles after the swap, readable
 * by ~350ms. "out": a quick reverse stagger, gone by the swap. Returns a
 * finish that jumps every part to its end state.
 */
export function assembleMapUI(root: HTMLElement, dir: "in" | "out") {
  const [header, body, hud] = Array.from(root.children) as HTMLElement[];
  const [sidebar, map] = Array.from(body.children) as HTMLElement[];
  const items = Array.from(sidebar.querySelectorAll<HTMLElement>(":scope > ul > li"));
  const detail = sidebar.lastElementChild as HTMLElement;

  // [element, seconds from the spin's start]
  const order: [HTMLElement, number][] =
    dir === "in"
      ? [
          [header, DARK_SPIN_SWAP],
          [map, DARK_SPIN_SWAP + 0.03],
          ...items.map((el, i): [HTMLElement, number] => [el, DARK_SPIN_SWAP + 0.015 + i * 0.027]),
          [hud, DARK_SPIN_SWAP + 0.1],
          [detail, DARK_SPIN_SWAP + 0.12],
        ]
      : [
          [hud, 0],
          [map, 0.03],
          [detail, 0.05],
          ...items.reverse().map((el, i): [HTMLElement, number] => [el, 0.05 + i * 0.02]),
          [header, 0.15],
        ];

  const runs = order.flatMap(([el, delay]) => {
    if (dir === "in") {
      el.style.opacity = "0";
      return [
        animate(el, { y: [8, 0] }, { delay, duration: 0.12, ease: MOTION_TOKENS.dark.ease }),
        animate(el, { opacity: [0, 1] }, { delay, duration: 0.08, ease: "easeOut" }),
      ];
    }
    return [animate(el, { opacity: 0, y: -6 }, { delay, duration: 0.05, ease: "easeIn" })];
  });
  return () => runs.forEach((r) => r.complete());
}
