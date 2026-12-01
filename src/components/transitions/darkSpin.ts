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
 *            top speed (~120ms)
 *   35-475   inner burst: half the size, the same motion turned the other
 *            way, 35ms behind, so the two read like gears
 *   90-210   two outline afterimages trail the burst 12deg and 24deg back,
 *            at 25% and 12%, only while it is fastest
 *   100-245  four curved swooshes trail the blades at their fastest, 100ms
 *            each; 80-348 shards fly out along the spin
 *   195-315  a narrow red band cuts across behind the bursts
 *   200-225  impact hold at peak size: the scene swaps here
 *   200-330  a red shockwave ring, invisible until now, bursts out from the
 *            burst's own size past the screen edges, fading as it goes
 *   225-440  exits: keeps turning and growing, faded out by 290
 *   205-355  five star sparks pop out around it, 15ms apart, 90ms each
 *   50-490   echo: the same motion 50ms behind, 12deg back, outline only,
 *            faded out by 340 (the inner burst by 325)
 * Every layer is transparent by ~355ms, so no burst lingers over the text
 * coming in; the layer is removed at ~490.
 * Every layer together, rasterised every 10ms on 1920x1080 and 390x844:
 * silhouette never above ~31% (desktop) / ~37% (phone) of the viewport;
 * times opacity it peaks at ~25% / ~30%, within 90% of that for 40-50ms.
 * The two-burst version (medium tier, phones, touch): ~30% / ~24% visible.
 */
const T = [0, 60, 200, 225, 440].map((ms) => ms / 440);
const BURST_SEC = 0.44;
const ECHO_DELAY = 0.05;
const INNER_DELAY = 0.035;
const INNER_SIZE = 0.5;
/** Afterimages: [rotation lag deg, opacity]. */
const AFTERIMAGES: [number, number][] = [
  [12, 0.25],
  [24, 0.12],
];
const AFTER_T = [0, 90, 120, 180, 210, 440].map((ms) => ms / 440);
/** From the hit, starting at the burst's own size (its tips, at the 1.35 peak). */
const RING = { delay: 0.2, duration: 0.13, from: 1.4 };
const BAND = { delay: 0.195, duration: 0.12, tilt: -18 };
/** Star sparks: [angle, distance vmax, colour, points]. */
const SPARKS: [number, number, string, 4 | 5][] = [
  [30, 30, OFF_WHITE, 4],
  [100, 26, RED, 5],
  [170, 33, OFF_WHITE, 5],
  [240, 28, RED, 4],
  [310, 31, OFF_WHITE, 4],
];
const ECHO_LAG_DEG = 12;
const SQUASH_T = [0, 80, 120, 200, 440].map((ms) => ms / 440);
/** Out by 290ms (its own start), so no burst lingers over the incoming text. */
const FADE_T = [0, 40, 200, 225, 290, 440].map((ms) => ms / 440);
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
/**
 * Four swooshes: part-circles around the spin's centre near the blade tips,
 * trailing the blades while the spin is fastest. [start angle, sweep, radius
 * in the 80vmax SVG's -100..100 units, colour].
 */
const ARCS: [number, number, number, string][] = [
  [20, 60, 82, RED],
  [110, 45, 74, NEAR_BLACK],
  [200, 70, 88, RED],
  [290, 50, 78, NEAR_BLACK],
];

function arc([start, sweep, r, colour]: [number, number, number, string]) {
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
  };
  const d = `M${at(start)} A${r} ${r} 0 0 1 ${at(start + sweep)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" style="${CENTRED}width:80vmax;height:80vmax;margin:-40vmax 0 0 -40vmax;opacity:0"><path d="${d}" fill="none" stroke="${colour}" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" style="${CENTRED}width:60vmax;height:60vmax;margin:-30vmax 0 0 -30vmax;opacity:0"><defs>${echo ? "" : fill}</defs>${blades}</svg>`;
}

/** An angular ring, uneven like the blades: red over a thin near-black edge. */
const RING_PATH = (() => {
  const pts = Array.from({ length: 12 }, (_, i) => {
    const a = ((i * 30 + (i % 3) * 7) * Math.PI) / 180;
    const r = i % 2 ? 88 : 96;
    return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
  });
  return `M${pts.join(" L")} Z`;
})();
const ring = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" style="${CENTRED}width:60vmax;height:60vmax;margin:-30vmax 0 0 -30vmax;opacity:0"><path d="${RING_PATH}" fill="none" stroke="${NEAR_BLACK}" stroke-width="3.5" vector-effect="non-scaling-stroke"/><path d="${RING_PATH}" fill="none" stroke="${RED}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;

/** A small 4- or 5-point star, framed like the shards. */
function spark(colour: string, points: 4 | 5) {
  const d =
    "M" +
    Array.from({ length: points * 2 }, (_, i) => {
      const a = (i * Math.PI) / points;
      const r = i % 2 ? 3.2 : 10;
      return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
    }).join(" L") +
    " Z";
  const frame = colour === RED ? OFF_WHITE : NEAR_BLACK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11 -11 22 22" style="${CENTRED}width:2.5vmax;height:2.5vmax;margin:-1.25vmax 0 0 -1.25vmax;opacity:0"><path d="${d}" fill="${colour}" stroke="${NEAR_BLACK}" stroke-width="3" vector-effect="non-scaling-stroke"/><path d="${d}" fill="${colour}" stroke="${frame}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

function shard(colour: string) {
  const frame = colour === RED ? OFF_WHITE : NEAR_BLACK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 20 20" style="${CENTRED}width:3vmax;height:3vmax;margin:-1.5vmax 0 0 -1.5vmax"><path d="M-2 -9 L8 4 L-6 7 Z" fill="${colour}" stroke="${NEAR_BLACK}" stroke-width="3" vector-effect="non-scaling-stroke"/><path d="M-2 -9 L8 4 L-6 7 Z" fill="${colour}" stroke="${frame}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

/** The burst's motion; the echo replays it ECHO_DELAY later, ECHO_LAG_DEG back. */
function spinBurst(
  el: Element,
  turn: number,
  lag: number,
  peak: number,
  delay: number,
  size = 1,
  fade = true,
) {
  const rotate = [0, -10, 190, 190, 255].map((deg) => turn * deg - lag);
  const runs = [
    animate(
      el,
      { rotate, scale: [0.33, 0.36, 1.35, 1.35, 1.8].map((v) => v * size) },
      { duration: BURST_SEC, delay, times: T, ease: [WIND_BACK, WHIP, "linear", EXIT] },
    ),
    // Squash at top speed, settled before the hit.
    animate(
      el,
      { scaleX: [1, 1, 1.06, 1, 1], scaleY: [1, 1, 0.95, 1, 1] },
      { duration: BURST_SEC, delay, times: SQUASH_T, ease: "easeInOut" },
    ),
  ];
  if (fade) {
    runs.push(
      animate(
        el,
        { opacity: [0, peak, peak, peak, 0, 0] },
        { duration: BURST_SEC, delay, times: FADE_T, ease: "linear" },
      ),
    );
  }
  return runs;
}

/**
 * Dark map open (clockwise), close and travel (counter-clockwise): a framed
 * starburst winds back, whips round as it grows, holds at its peak while the
 * caller swaps the scene (DARK_SPIN_SWAP), and leaves, with a smaller inner
 * burst counter-rotating inside it. On the high tier, desktop, an echo, two
 * afterimages, a shockwave ring, a red band, five shards, four swooshes and
 * five sparks layer over them (21 elements); the medium tier, phones and
 * touch draw the two bursts alone. One fixed layer above everything,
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
  // Bottom to top: the red band (behind everything), the ring, the two
  // afterimages and the echo, then the main burst and the counter-rotating
  // inner burst over its open centre. Shards, swooshes and sparks are added
  // on top below. Built only from the constants above, never user content.
  layer.innerHTML =
    (layered
      ? `<div style="${CENTRED}width:160vmax;height:9vh;margin:-4.5vh 0 0 -80vmax;background:${RED};opacity:0"></div>` +
        ring() +
        starburst(clockwise, true) +
        starburst(clockwise, true) +
        starburst(clockwise, true)
      : "") +
    starburst(clockwise, false) +
    starburst(!clockwise, false);
  document.body.append(layer);
  const els = Array.from(layer.children) as HTMLElement[];
  const [burst, inner] = els.slice(layered ? 5 : 0);

  const runs: AnimationPlaybackControls[] = [
    ...spinBurst(burst, turn, 0, 1, 0),
    // The other way round, half the size, a beat behind: gears.
    ...spinBurst(inner, -turn, 0, 1, INNER_DELAY, INNER_SIZE),
  ];

  if (layered) {
    const [band, ringEl, ...outlines] = els;
    const [after1, after2, echo] = outlines;
    runs.push(...spinBurst(echo, turn, turn * ECHO_LAG_DEG, 0.6, ECHO_DELAY));

    // Faint copies trailing the burst, only while it is fastest.
    [after1, after2].forEach((el, k) => {
      const [lag, peak] = AFTERIMAGES[k];
      runs.push(
        ...spinBurst(el, turn, turn * lag, peak, 0, 1, false),
        animate(
          el,
          { opacity: [0, 0, peak, peak, 0, 0] },
          { duration: BURST_SEC, times: AFTER_T, ease: "linear" },
        ),
      );
    });

    // At the hit: the ring bursts out past the edges, the band cuts across.
    runs.push(
      // Opacity starts at 0: an animation holds its first frame while it waits
      // for its delay, and a 1 there showed the ring from the very first frame.
      animate(
        ringEl,
        { scale: [RING.from, 3], opacity: [0, 1, 0] },
        { delay: RING.delay, duration: RING.duration, times: [0, 0.05, 1], ease: "easeOut" },
      ),
      animate(
        band,
        { x: ["-110vw", "110vw"], rotate: [turn * BAND.tilt, turn * BAND.tilt] },
        { delay: BAND.delay, duration: BAND.duration, ease: "easeInOut" },
      ),
      animate(
        band,
        { opacity: [0, 1, 1, 0] },
        { delay: BAND.delay, duration: BAND.duration, times: [0, 0.15, 0.85, 1], ease: "linear" },
      ),
    );

    // On the exit: star sparks pop out around the burst, one after another.
    SPARKS.forEach(([angle, dist, colour, points], i) => {
      layer.insertAdjacentHTML("beforeend", spark(colour, points));
      const el = layer.lastElementChild as HTMLElement;
      const a = (angle * Math.PI) / 180;
      const x = `${(Math.sin(a) * dist).toFixed(2)}vmax`;
      const y = `${(-Math.cos(a) * dist).toFixed(2)}vmax`;
      runs.push(
        animate(
          el,
          { x: [x, x], y: [y, y], rotate: [0, turn * 40], scale: [0, 1.2, 0.8], opacity: [0, 1, 0] },
          { duration: 0.09, delay: 0.205 + i * 0.015, ease: "easeOut" },
        ),
      );
    });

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

    // Swooshes: they turn with the spin, trailing the blades at its fastest,
    // and are gone within 100ms.
    ARCS.forEach((spec, i) => {
      layer.insertAdjacentHTML("beforeend", arc(spec));
      runs.push(
        animate(
          layer.lastElementChild as HTMLElement,
          { rotate: [0, turn * 40], opacity: [0, 1, 0] },
          { duration: 0.1, delay: 0.1 + i * 0.015, ease: "easeOut" },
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
