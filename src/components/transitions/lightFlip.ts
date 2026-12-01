import { animate, type AnimationPlaybackControls } from "framer-motion";
import { useUIStore, type TabId } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { isTravel } from "@/components/transitions/tabChangeKind";
import { copyOf, isCompact, navDirection } from "@/components/transitions/darkCards";
import {
  LIGHT_FADE_SEC,
  LIGHT_FLIP,
  LIGHT_FLIP_EASE,
  LIGHT_FLIP_SEC,
  LIGHT_FLIP_TURNED,
  LIGHT_REVEAL,
  LIGHT_SPLASH,
  LIGHT_SWEEP,
} from "@/theme/lightMotion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

/**
 * Light only, every nav tab change: the TAROT FLIP on a desktop at the high
 * tier, the SPLASH on phones, touch and the mid tier, and a crossfade on the
 * low tier. Travel from the map has the map ripple (lightRipple.ts); reduced
 * motion cuts. Dark never reaches any of this.
 *
 * The flip (timeline in lightMotion.ts: lift, an even turn, glint at the
 * middle, settle) is one card with two faces, both moved the same way around
 * the same point on screen, under a 1400px perspective vanishing there (set on
 * each face's container: the copy's layer, the panel's parent):
 *   front: an inert copy of the old tab panel (tarot frame and all) in a
 *          fixed layer at z 5, taken the moment the tab is set, before React
 *          re-renders; media as light placeholders, ids stripped
 *   back:  the real tab panel, set to face away at once, so the new page
 *          mounts unseen and turns in; backface-visibility hides each face
 *          past edge-on, which is also where the numeral changes
 * Overflow: the copy's layer clips to the viewport, and Shell's overflow:
 * clip cuts the real panel, so neither can add scroll. On landing the panel's
 * transform is cleared (transform: none, crisp text) and the copy, already
 * facing away, is removed in the same callback.
 *
 * The splash uncovers the new page with one irregular, wavy-edged shape
 * (SPLASH_POINTS, the same 22 points throughout) growing and turning from the
 * tapped nav item: the real panel is clipped to it as a polygon(), and the
 * old page's copy on top has the same shape cut out of it (an even-odd
 * path()), so the old page stays until covered, even where the new page is
 * shorter. A thin edge line (a cyan core on a soft blue band) follows the
 * outline in its own layer: an SVG path of the same points, moved by its
 * transform with a non-scaling stroke. Both clips are cleared at the end.
 *
 * Both play with the SWEEP (playSweep): soft blue bars crossing behind the
 * card, in a fixed layer at z -5, over the background (-10) and under the
 * tarot card (-1) and the copy (5), so they show where the card is not: its
 * margins, and the whole screen while the flip is edge-on.
 *
 * Animations only, no timers and no React state. Anything that cuts a move
 * short (another tab change, a theme toggle) finishes it at once, so no
 * transform, hidden title or placeholder is ever left behind.
 */

const PERSPECTIVE = 1400;
/** Copy media placeholders: --raised, so their shape still reads. */
const RAISED = "#e9f0f7";
const ICE = "#f7fbff";
/** Room for the frame's top cartouche and bottom ornament outside the card. */
const ORNAMENT = 10;

export type LightTabMove = "flip" | "splash" | "fade";
/**
 * How a light nav tab change plays on this device now. The subscription
 * below and SliceTransition ask it in the same update.
 */
export const lightTabMove = (): LightTabMove => {
  const tier = usePerfStore.getState().tier;
  if (tier === "low") return "fade";
  return tier === "high" && !isCompact() ? "flip" : "splash";
};

/**
 * When the latest flip or splash started (ms), or -Infinity once it has
 * finished, and when (seconds from then) its page's title and cards start
 * rising, how many cards get their own slot, and when media fades in.
 */
let stageFrom = -Infinity;
let stage = { at: LIGHT_FLIP_TURNED, slots: LIGHT_REVEAL.items.slots, mediaAt: LIGHT_FLIP_SEC };
/** Moves on the card (stopped where they are: their final values would put a
 * transform back) and reveals on the page (completed, so text lands at rest). */
let moves: AnimationPlaybackControls[] = [];
let reveals: AnimationPlaybackControls[] = [];
/** Cleanups still owed; each runs once, on landing or on finish(). */
const owed = new Set<() => void>();
function once(fn: () => void) {
  const run = () => {
    if (owed.delete(run)) fn();
  };
  owed.add(run);
  return run;
}

/**
 * Told when a flip, splash or fade starts moving the card (true) and when it
 * has landed or been finished (false). TarotFrame holds its own motion
 * meanwhile.
 */
const moveWatchers = new Set<(moving: boolean) => void>();
export function watchLightMove(fn: (moving: boolean) => void) {
  moveWatchers.add(fn);
  return () => void moveWatchers.delete(fn);
}
const setMoving = (moving: boolean) => moveWatchers.forEach((fn) => fn(moving));

/** Ends the running flip, fade or reveal at its final state, at once. */
function finish() {
  moves.forEach((run) => run.stop());
  reveals.forEach((run) => run.complete());
  moves = [];
  reveals = [];
  [...owed].forEach((run) => run());
  stageFrom = -Infinity;
}

const bleed = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--card-bleed")) || 0;

/** A fixed, inert, viewport-clipped layer over the page and under the nav. */
function overlay() {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  // Shell's text colour, which the copy inherits there.
  layer.className = "text-p3-white";
  layer.style.cssText = "position:fixed;inset:0;z-index:5;overflow:hidden;pointer-events:none";
  document.body.append(layer);
  return layer;
}

/**
 * The tab panel's copy in a box cut to the visible part of the card (plus
 * room for the ornaments), so the moving layer stays screen-sized.
 */
function panelCopy(panel: HTMLElement, layer: HTMLElement) {
  const r = panel.getBoundingClientRect();
  const e = bleed() + ORNAMENT;
  const top = Math.max(r.top - e, 0);
  const box = document.createElement("div");
  box.style.cssText = `position:absolute;left:${r.left - e}px;top:${top}px;width:${r.width + 2 * e}px;height:${Math.min(r.bottom + e, window.innerHeight) - top}px;overflow:hidden`;
  const copy = copyOf(panel, RAISED);
  copy.removeAttribute("role");
  copy.style.cssText += `;position:relative;top:${r.top - top}px;left:${e}px;width:${r.width}px;margin:0`;
  box.append(copy);
  layer.append(box);
  return box;
}

/** Low tier: the old page's copy fades out over the new page, swapped in under it. */
function playFade(panel: HTMLElement) {
  const layer = overlay();
  panelCopy(panel, layer);
  setMoving(true);
  const done = once(() => {
    layer.remove();
    setMoving(false);
  });
  const run = animate(layer, { opacity: [1, 0] }, { duration: LIGHT_FADE_SEC, ease: "easeOut" });
  moves.push(run);
  run.then(done);
}

/** `dir`: 1 moving down the nav, -1 moving up, which turns the card the other way round. */
function playFlip(panel: HTMLElement, dir: number) {
  stageFrom = performance.now();
  setMoving(true);
  stage = { at: LIGHT_FLIP_TURNED, slots: LIGHT_REVEAL.items.slots, mediaAt: LIGHT_FLIP_SEC };
  const r = panel.getBoundingClientRect();
  const b = bleed();
  // The visible part of the card, and its centre: the turn's axis and the
  // perspective's vanishing point, the same screen point for every face.
  const top = Math.max(r.top - b, 0);
  const height = Math.min(r.bottom + b, window.innerHeight) - top;
  const cx = r.left + r.width / 2;
  const cy = top + height / 2;
  const turn = 180 * dir;

  // Perspective on each face's container, vanishing at that same point.
  const holder = panel.parentElement as HTMLElement;
  const at = holder.getBoundingClientRect();
  holder.style.perspective = `${PERSPECTIVE}px`;
  holder.style.perspectiveOrigin = `${cx - at.left}px ${cy - at.top}px`;
  const layer = overlay();
  layer.style.perspective = `${PERSPECTIVE}px`;
  layer.style.perspectiveOrigin = `${cx}px ${cy}px`;
  const front = panelCopy(panel, layer);
  front.style.transformOrigin = `${cx - front.offsetLeft}px ${cy - front.offsetTop}px`;

  // The glint rides its own face over the back one, clipped to the card.
  const glintFace = document.createElement("div");
  glintFace.style.cssText = `position:absolute;left:${r.left - b}px;top:${top}px;width:${r.width + 2 * b}px;height:${height}px;overflow:hidden;transform-origin:${cx - r.left + b}px ${cy - top}px`;
  // Cyan only on blue: a cyan core between soft blue edges.
  const band = document.createElement("div");
  band.style.cssText =
    "position:absolute;top:0;bottom:0;left:0;width:28px;opacity:0;background:linear-gradient(90deg,transparent,rgb(18 105 204 / 0.35) 30%,#51eefc 46% 54%,rgb(18 105 204 / 0.35) 70%,transparent)";
  glintFace.append(band);
  layer.append(glintFace);

  panel.style.transformOrigin = `${cx - r.left}px ${cy - r.top}px`;
  // Face away now, before React swaps the page in.
  panel.style.transform = `rotateY(${-turn}deg)`;
  for (const face of [front, glintFace, panel]) {
    face.style.backfaceVisibility = "hidden";
    face.style.willChange = "transform";
  }

  const land = once(() => {
    layer.remove();
    holder.style.perspective = "";
    holder.style.perspectiveOrigin = "";
    panel.style.transform = "";
    panel.style.transformOrigin = "";
    panel.style.backfaceVisibility = "";
    panel.style.willChange = "";
    setMoving(false);
  });
  // Lift, turn, settle: one set of key times for every face.
  const { lift, scale, rise, glint } = LIGHT_FLIP;
  const smooth = MOTION_TOKENS.light.ease;
  const times = [0, lift / LIGHT_FLIP_SEC, LIGHT_FLIP_TURNED / LIGHT_FLIP_SEC, 1];
  const faces: [HTMLElement, number][] = [
    [front, 0],
    [glintFace, -turn],
    [panel, -turn],
  ];
  for (const [face, from] of faces) {
    moves.push(
      animate(
        face,
        { rotateY: [from, from, from + turn, from + turn] },
        { duration: LIGHT_FLIP_SEC, times, ease: ["linear", LIGHT_FLIP_EASE, "linear"] },
      ),
      animate(
        face,
        { scale: [1, scale, scale, 1], y: [0, rise, rise, 0] },
        { duration: LIGHT_FLIP_SEC, times, ease: [smooth, "linear", smooth] },
      ),
    );
  }
  // Across the incoming face, the way the card turns, from edge-on (the
  // middle of the turn) as it opens out.
  const w = glintFace.offsetWidth;
  moves.push(
    animate(
      band,
      { x: dir > 0 ? [-28, w] : [w, -28], opacity: [0, 1, 1, 0] },
      { delay: lift + LIGHT_FLIP.turn / 2, duration: glint, ease: "linear" },
    ),
  );
  Promise.all(moves).then(land);
}

/**
 * The sweep: `bars` (width as a share of the viewport, seconds) cross from
 * the side the nav moved from, 50ms apart, each a static gradient from
 * #1269cc to a lighter blue with a 2px cyan glint on its leading edge, skewed
 * the way it travels. Each starts and ends fully off-screen, so nothing is
 * left behind; removed when the last has crossed.
 */
function playSweep(dir: number, bars: { w: number; sec: number }[]) {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:-5;overflow:hidden;pointer-events:none";
  document.body.append(layer);
  const W = window.innerWidth;
  // How far a bar 150% of the screen tall leans out at its skew.
  const lean = 0.75 * window.innerHeight * Math.tan((LIGHT_SWEEP.skew * Math.PI) / 180);
  const runs = bars.map(({ w, sec }, i) => {
    const width = w * W;
    const bar = document.createElement("div");
    bar.style.cssText = `position:absolute;top:-25%;left:0;width:${width}px;height:150%;background:linear-gradient(${dir > 0 ? 90 : 270}deg,#1269cc,#5b9de6);will-change:transform`;
    const glint = document.createElement("div");
    glint.style.cssText = `position:absolute;top:0;bottom:0;${dir > 0 ? "right" : "left"}:0;width:2px;background:#51eefc`;
    bar.append(glint);
    layer.append(bar);
    const off = width + lean;
    const skew = -LIGHT_SWEEP.skew * dir;
    return animate(
      bar,
      { x: dir > 0 ? [-off, W + lean] : [W + lean, -off], skewX: [skew, skew] },
      { delay: i * LIGHT_SWEEP.stagger, duration: sec, ease: LIGHT_SWEEP.ease },
    );
  });
  moves.push(...runs);
  const done = once(() => layer.remove());
  Promise.all(runs).then(done);
}

const SVG = "http://www.w3.org/2000/svg";

/**
 * The splash's outline: 22 points round a unit circle whose radius swells and
 * dips unevenly (two slow waves and a fine ripple), like water spreading.
 */
const SPLASH_POINTS = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * 2 * Math.PI;
  const r =
    1 + 0.09 * Math.sin(3 * a + 0.4) + 0.05 * Math.sin(5 * a + 2.1) + 0.03 * Math.sin(11 * a + 1.3);
  return [r * Math.cos(a), r * Math.sin(a)] as const;
});
const TAU = 2 * Math.PI;
/** How far the unrotated outline reaches from its centre at angle `a`. */
function reach(a: number) {
  const n = SPLASH_POINTS.length;
  const at = ((a % TAU) + TAU) % TAU;
  const i = Math.floor(at / (TAU / n)) % n;
  const [x1, y1] = SPLASH_POINTS[i];
  const [x2, y2] = SPLASH_POINTS[(i + 1) % n];
  // Where the ray at `at` meets the edge between point i and point i + 1.
  const [ex, ey] = [x2 - x1, y2 - y1];
  return (x1 * ey - y1 * ex) / (Math.cos(at) * ey - Math.sin(at) * ex);
}
/**
 * The scale at which the outline, turned `deg`, just covers the rectangle
 * (left, top, right, bottom) seen from (ox, oy): the most any point on its
 * edge asks for, sampled densely, plus 2%. The outline is star-shaped round
 * its centre, so covering the rectangle's edge covers all of it.
 */
function coverScale(ox: number, oy: number, rect: [number, number, number, number], deg: number) {
  const [l, t, r, b] = rect;
  const turn = (deg * Math.PI) / 180;
  let most = 0;
  for (let k = 0; k <= 24; k++) {
    const f = k / 24;
    for (const [x, y] of [
      [l + (r - l) * f, t],
      [l + (r - l) * f, b],
      [l, t + (b - t) * f],
      [r, t + (b - t) * f],
    ]) {
      const dx = x - ox;
      const dy = y - oy;
      most = Math.max(most, Math.hypot(dx, dy) / reach(Math.atan2(dy, dx) - turn));
    }
  }
  return most * 1.02;
}

/** The splash, from the new tab's nav item (the one on screen). */
function playSplash(panel: HTMLElement, tab: TabId) {
  stageFrom = performance.now();
  setMoving(true);
  stage = { at: LIGHT_SPLASH.contentAt, slots: LIGHT_SPLASH.slots, mediaAt: LIGHT_SPLASH.sec };
  const W = window.innerWidth;
  const H = window.innerHeight;
  const p = panel.getBoundingClientRect();
  const item = Array.from(
    document.querySelectorAll<HTMLElement>(`#tab-mobile-${tab}, #tab-desktop-${tab}`),
  ).find((el) => el.getClientRects().length > 0);
  // No nav item on screen: the visible part of the card's centre.
  const o = item?.getBoundingClientRect() ?? p;
  const ox = o.left + o.width / 2;
  const oy = (Math.max(o.top, 0) + Math.min(o.bottom, H)) / 2;
  // Grown just until it covers the visible card (ornaments included, down to
  // the screen's foot, where a longer new page may reach), so the whole
  // duration is coverage someone can see, never growth off-screen.
  const e = bleed() + ORNAMENT;
  const S = coverScale(
    ox,
    oy,
    [p.left - e, Math.max(p.top - e, 0), p.right + e, H],
    LIGHT_SPLASH.turn,
  );

  const layer = overlay();
  panelCopy(panel, layer);
  const edgeLayer = overlay();
  edgeLayer.style.zIndex = "6";
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  const edge = document.createElementNS(SVG, "g");
  edge.setAttribute("fill", "none");
  edge.setAttribute("stroke-linejoin", "round");
  const d = `M${SPLASH_POINTS.map(([x, y]) => `${x} ${y}`).join("L")}Z`;
  // Cyan only on blue: a cyan core on a soft blue band.
  for (const [colour, width] of [["rgb(18 105 204 / 0.5)", 3], ["#51eefc", 1]] as const) {
    const line = document.createElementNS(SVG, "path");
    line.setAttribute("d", d);
    line.setAttribute("stroke", colour);
    line.setAttribute("stroke-width", String(width));
    line.setAttribute("vector-effect", "non-scaling-stroke");
    edge.append(line);
  }
  svg.append(edge);
  edgeLayer.append(svg);

  // `q` 0..1 is the share of the card covered, near enough (area goes with
  // the square of the size), so an even ease on it spreads evenly.
  const grow = (q: number) => {
    const s = S * Math.sqrt(q);
    const deg = q * LIGHT_SPLASH.turn;
    const cos = Math.cos((deg * Math.PI) / 180);
    const sin = Math.sin((deg * Math.PI) / 180);
    const pts = SPLASH_POINTS.map(([x, y]) => [ox + s * (x * cos - y * sin), oy + s * (x * sin + y * cos)]);
    panel.style.clipPath = `polygon(${pts.map(([x, y]) => `${x - p.left}px ${y - p.top}px`).join(",")})`;
    layer.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${pts.map(([x, y]) => `${x} ${y}`).join("L")}Z")`;
    edge.setAttribute("transform", `translate(${ox} ${oy}) rotate(${deg}) scale(${s})`);
  };
  // Covered now, before React swaps the page in.
  grow(0);

  const land = once(() => {
    layer.remove();
    edgeLayer.remove();
    panel.style.clipPath = "";
    setMoving(false);
  });
  const { sec, ease } = LIGHT_SPLASH;
  moves.push(
    animate(0, 1, { duration: sec, ease, onUpdate: grow }),
    animate(edgeLayer, { opacity: [1, 1, 0] }, { duration: sec, times: [0, 0.6, 1], ease: "easeOut" }),
  );
  Promise.all(moves).then(land);
}

/**
 * Ref of the new page in a flip or splash, so it runs once the page has
 * mounted; does nothing unless one has just started. The page skipped its
 * own entrance (tabStagger.ts); from stage.at (the flip's landing), the
 * title's letters rise and settle and its underline draws, then each
 * data-stagger="item" (Card, Panel) drifts up 30ms apart. Iframes and videos
 * wait behind a light placeholder until stage.mediaAt, then fade in. Inline styles are cleared afterwards so
 * the cards' CSS hover still works.
 */
export function stageLightPage(content: HTMLElement | null) {
  if (!content) return;
  const elapsed = (performance.now() - stageFrom) / 1000;
  if (elapsed > stage.at) return;
  const at = stage.at - elapsed;
  const mediaAt = stage.mediaAt - elapsed;
  const { letter, underline, items, media, ease } = LIGHT_REVEAL;
  const reveal: AnimationPlaybackControls[] = [];
  const restore: HTMLElement[] = [];
  const holds: HTMLElement[] = [];

  const heading = content.querySelector<HTMLElement>('[data-stagger="heading"]');
  if (heading) {
    heading.style.opacity = "0";
    reveal.push(animate(heading, { opacity: [0, 1] }, { delay: at, duration: 0.001 }));
    heading.querySelectorAll<HTMLElement>("h2 > span[aria-hidden] > span").forEach((el, i) => {
      reveal.push(
        animate(
          el,
          { y: ["40%", "0%"], opacity: [0, 1] },
          { delay: at + i * letter.step, duration: letter.duration, ease },
        ),
      );
    });
    const line = heading.querySelector<HTMLElement>("h2 > span.origin-left");
    if (line) {
      reveal.push(
        animate(line, { scaleX: [0, 1] }, { delay: at + underline.delay, duration: underline.duration, ease }),
      );
    }
  }

  const found = Array.from(content.querySelectorAll<HTMLElement>('[data-stagger="item"]'));
  // An item inside another (a card in a panel) rides with its outer one.
  found
    .filter((el) => !found.some((o) => o !== el && o.contains(el)))
    .forEach((el, i) => {
      el.style.opacity = "0";
      restore.push(el);
      reveal.push(
        animate(
          el,
          { y: [10, 0], opacity: [0, 1] },
          { delay: at + items.at + Math.min(i, stage.slots) * items.step, duration: items.duration, ease },
        ),
      );
    });

  content.querySelectorAll<HTMLElement>("iframe, video").forEach((el) => {
    const parent = el.offsetParent as HTMLElement | null;
    if (!parent) return; // not laid out: nothing to cover
    const hold = document.createElement("div");
    hold.setAttribute("aria-hidden", "true");
    hold.style.cssText = `position:absolute;left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px;background:${ICE};pointer-events:none;display:flex;align-items:center;justify-content:center`;
    const sheet = document.createElement("div");
    sheet.style.cssText =
      "height:80%;aspect-ratio:1/1.414;max-width:80%;border:1px solid rgb(109 154 199 / 0.5)";
    hold.append(sheet);
    parent.append(hold);
    holds.push(hold);
    el.style.opacity = "0";
    restore.push(el);
    reveal.push(
      animate(el, { opacity: [0, 1] }, { delay: mediaAt, duration: media, ease: "easeOut" }),
      animate(hold, { opacity: [1, 0] }, { delay: mediaAt, duration: media, ease: "easeOut" }),
    );
  });

  const done = once(() => {
    if (heading) heading.style.opacity = "";
    restore.forEach((el) => {
      el.style.opacity = "";
      el.style.transform = "";
    });
    holds.forEach((hold) => hold.remove());
  });
  reveals.push(...reveal);
  Promise.all(reveal).then(done);
}

// Inside setActiveTab, before React re-renders: the DOM still shows the old
// page, which is what the copy needs. Read-only on the store. Imported for
// this side effect by SliceTransition, which brings the new page in.
const unsubscribe = useUIStore.subscribe((s, prev) => {
  if (s.activeTab === prev.activeTab) return;
  finish();
  if (isTravel()) return;
  if (useThemeStore.getState().theme !== "light") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const panel = document.querySelector<HTMLElement>('[role="tabpanel"]');
  if (!panel) return;
  const move = lightTabMove();
  if (move === "fade") return playFade(panel);
  const dir = navDirection(prev.activeTab, s.activeTab);
  if (move === "flip") playFlip(panel, dir);
  else playSplash(panel, s.activeTab);
  playSweep(dir, LIGHT_SWEEP[move]);
});
// A theme toggle mid-move finishes it at once.
const unsubscribeTheme = useThemeStore.subscribe(finish);
// Dev: a hot reload would otherwise add a second listener.
import.meta.hot?.dispose(() => {
  unsubscribe();
  unsubscribeTheme();
  finish();
});
