import { animate, type AnimationPlaybackControls } from "framer-motion";
import { TABS, useUIStore } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { isTravel } from "@/components/transitions/tabChangeKind";
import {
  DARK_CARD_FADE_SEC,
  DARK_DEAL_DELAY,
  DARK_DEAL_SEC,
  DARK_RISE_DELAY,
  DARK_RISE_SEC,
  DARK_TAB_TRANSITION,
  deckPose,
  restingPose,
} from "@/theme/darkMotion";

const NEAR_BLACK = "#0E0E10";
/** How far each card's fill and edges reach past the content, as in CSS. */
const bleed = () => (window.matchMedia("(min-width: 768px)").matches ? 16 : 8);

/**
 * DRAW timeline, ms from the tab being set:
 *   0        the old page's copy covers it (above the new one); the top
 *            resting card hides: the new page now occupies its pose
 *   0-200    the old page is flicked off to the right (and down when moving
 *            down the nav, up when moving up), tilting 10deg, accelerating
 *   ~76-276  the new page rises from the top resting card's pose to the
 *            front, carrying its content, overshooting slightly on the way in
 *   60-260   the bottom resting card moves up to the top resting pose
 *   260-360  a new bottom card slides into the stack; the deck shows 2 again
 *   200-468  heading, then each card or panel, pops in 28ms apart
 *   ~276-426 iframes and videos fade in over their placeholders
 * Moving elements: the old page's copy, the new page, two resting cards.
 */
const FLICK_SEC = 0.2;
const FLICK: [number, number, number, number] = [0.55, 0, 1, 0.45];
const SHIFT_FROM = 0.06;
const SHIFT_TO = 0.26;
const REFILL_END = 0.36;
const DRAW_POPS_AT = 0.2;

/**
 * DEAL timeline, ms from the tab being set:
 *   0-180    the old page's copy drops back onto the top resting pose and
 *            turns into a plain resting card; the resting cards shift down
 *            one place, the bottom one sliding out of the stack
 *   ~126-306 the new page is dealt on top from the right (below when moving
 *            down the nav, above when moving up), carrying its content
 *   320      the copy is removed and the deck is back on its two poses
 *   250-490  heading, then each card or panel, pops in 28ms apart
 *   ~306-456 iframes and videos fade in over their placeholders
 * Moving elements: the old page's copy, the new page, two resting cards.
 */
const DROP_SEC = 0.18;
const DEAL_DONE = 0.32;
const DEAL_POPS_AT = 0.25;

const POP_STEP_SEC = 0.028;
const POP_SLOTS = 6;

/** The new page's pops and media fade, set by the transition that started. */
let stageFrom = -Infinity;
let popsAt = 0;
let landsAt = 0;
/** The top resting card's tilt for the page being left: the draw starts there. */
let rise = restingPose(0, 0).rotate;
export const riseRotation = () => rise;

/** Until when a draw or deal owns the resting cards (RestingDeck holds still). */
let busyUntil = 0;
export const deckBusy = () => performance.now() < busyUntil;

/** The tab panel's height: what the deck's cards are sized and tilted by. */
const deckHeight = (el: HTMLElement) => (el.parentElement ?? el).offsetHeight;

/**
 * Inert copy of `el` as it is right now. Media becomes a dark placeholder of
 * the same size (nothing reloads or plays twice) and ids are stripped.
 */
function copyOf(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement;
  const media = el.querySelectorAll<HTMLElement>("iframe, video");
  copy.querySelectorAll<HTMLElement>("iframe, video").forEach((m, i) => {
    const r = media[i].getBoundingClientRect();
    const box = document.createElement("div");
    box.className = m.className;
    box.style.cssText = `display:${getComputedStyle(media[i]).display === "inline" ? "inline-block" : "block"};width:${r.width}px;height:${r.height}px;background:${NEAR_BLACK}`;
    m.replaceWith(box);
  });
  copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copy.removeAttribute("id");
  return copy;
}

/**
 * The old page, card edges and all, cut to the viewport so the moving box
 * stays screen-sized however long the page is, in a fixed layer at `z`:
 * 5 sits over the new page (draw), 3 between the resting cards and the new
 * page (deal). Its pivot is the card's top-right corner, like the resting
 * cards'.
 */
function pageCopy(page: HTMLElement, z: number) {
  const r = page.getBoundingClientRect();
  const b = bleed();
  const top = Math.max(r.top - b, 0);
  const height = Math.min(r.bottom + b, window.innerHeight) - top;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText = `position:fixed;inset:0;z-index:${z};overflow:hidden;pointer-events:none`;
  document.body.append(layer);

  const box = document.createElement("div");
  box.style.cssText = `position:absolute;left:${r.left - b}px;top:${top}px;width:${r.width + 2 * b}px;height:${height}px;transform-origin:${r.width + 2 * b}px ${r.top - b - top}px;will-change:transform,opacity`;
  const copy = copyOf(page);
  copy.style.cssText += `;position:absolute;top:${r.top - top}px;left:${b}px;width:${r.width}px;margin:0;opacity:1;transform:none`;
  box.append(copy);
  layer.append(box);
  return { layer, box };
}

/** The resting cards (DeckCard), nearest first, as RestingDeck renders them. */
const restingCards = () =>
  [1, 2].map((n) => document.querySelector<HTMLElement>(`[data-deck="${n}"]`));

/**
 * Every call carries the full pose, so Framer Motion's stored transform for
 * the card always matches; settle puts the resting style back, for the page
 * now in front (the deck's ResizeObserver does the same on any later resize).
 */
const settle = (card: HTMLElement, pose: 0 | 1) => {
  card.style.transform = deckPose(restingPose(pose, deckHeight(card)));
  card.style.opacity = "";
};

function playDraw(page: HTMLElement, dir: number) {
  stageFrom = performance.now();
  busyUntil = stageFrom + REFILL_END * 1000;
  popsAt = DRAW_POPS_AT;
  landsAt = DARK_RISE_DELAY + DARK_RISE_SEC;

  const { layer, box } = pageCopy(page, 5);
  const r = page.getBoundingClientRect();
  const runs: AnimationPlaybackControls[] = [
    animate(
      box,
      { x: 1.1 * (r.width + 2 * bleed()), y: dir * 0.15 * window.innerHeight, rotate: dir * 10 },
      { duration: FLICK_SEC, ease: FLICK },
    ),
  ];
  runs[0].then(() => layer.remove());

  const [near, far] = restingCards();
  if (!near || !far) return;
  const h = deckHeight(page);
  const [p1, p2] = [restingPose(0, h), restingPose(1, h)];
  const t = (s: number) => s / REFILL_END;
  // The new page takes the top card's place; it comes back when the bottom
  // card has moved up into that place.
  runs.push(
    animate(
      near,
      { ...poseFrames(p1, 3), opacity: [0, 0, 1] },
      { duration: SHIFT_TO, times: [0, 0.99, 1], ease: "linear" },
    ),
    // Up into the top pose, then back below as the new bottom card, sliding in.
    animate(
      far,
      {
        x: [p2.x, p2.x, p1.x, p2.x + 10, p2.x],
        y: [p2.y, p2.y, p1.y, p2.y + 10, p2.y],
        rotate: [p2.rotate, p2.rotate, p1.rotate, p2.rotate - 1.5, p2.rotate],
        opacity: [1, 1, 1, 0, 1],
      },
      {
        duration: REFILL_END,
        times: [0, t(SHIFT_FROM), t(SHIFT_TO), t(SHIFT_TO) + 0.001, 1],
        ease: ["linear", "easeOut", "linear", "easeOut"],
      },
    ),
  );
  Promise.all(runs.slice(1)).then(() => {
    settle(near, 0);
    settle(far, 1);
  });
}

function playDeal(page: HTMLElement) {
  stageFrom = performance.now();
  busyUntil = stageFrom + DEAL_DONE * 1000;
  popsAt = DEAL_POPS_AT;
  landsAt = DARK_DEAL_DELAY + DARK_DEAL_SEC;

  const { layer, box } = pageCopy(page, 3);
  const h = deckHeight(page);
  const [p1, p2] = [restingPose(0, h), restingPose(1, h)];
  // The old page turns into a plain resting card as it drops back.
  const rest = document.createElement("div");
  rest.className = "dark-deck-card";
  // Over the copied page, whose .dark-card is its own stacking context (z 4).
  rest.style.cssText = "inset:0;z-index:10;opacity:0";
  box.append(rest);

  const runs: AnimationPlaybackControls[] = [
    animate(box, { ...p1, scale: 1 }, { duration: DROP_SEC, ease: "easeOut" }),
    animate(rest, { opacity: [0, 0, 1] }, { duration: DROP_SEC, times: [0, 0.33, 1] }),
  ];

  const [near, far] = restingCards();
  if (near && far) {
    runs.push(
      animate(near, poseFrames(p1, 1, p2), { duration: DROP_SEC, ease: "easeOut" }),
      animate(
        far,
        { ...poseFrames(p2, 1, { x: p2.x + 10, y: p2.y + 10, rotate: p2.rotate - 1.5 }), opacity: [1, 0] },
        { duration: DROP_SEC, ease: "easeOut" },
      ),
    );
  }
  // Once the new page has landed, everything is back where it rests: the
  // copy's place is the top pose, which the top card resumes. (An idle
  // animation as the clock, so no timer to leak.)
  animate(box, { opacity: 1 }, { duration: DEAL_DONE }).then(() => {
    runs.forEach((run) => run.stop());
    layer.remove();
    if (near && far) {
      settle(near, 0);
      settle(far, 1);
    }
  });
}

/** Keyframes for x, y and rotate: `n` frames on `from`, or `from` to `to`. */
function poseFrames(
  from: { x: number; y: number; rotate: number },
  n: number,
  to?: { x: number; y: number; rotate: number },
) {
  const frames = (k: "x" | "y" | "rotate") =>
    to ? [from[k], to[k]] : Array.from({ length: n }, () => from[k]);
  return { x: frames("x"), y: frames("y"), rotate: frames("rotate") };
}

/** Low tier: the old page's copy fades out over the swapped-in new page. */
function playFade(page: HTMLElement) {
  const { layer, box } = pageCopy(page, 5);
  animate(box, { opacity: 0 }, { duration: DARK_CARD_FADE_SEC, ease: "easeOut" }).then(() =>
    layer.remove(),
  );
}

/**
 * Ref of the new page in a draw or deal, so it runs once the page has
 * mounted; does nothing unless one has just started.
 *   Pops: the data-stagger="heading" element, then each data-stagger="item"
 *   (Card, Panel), 28ms apart, while the page is still settling. The tabs
 *   skip their own stagger meanwhile (tabStagger.ts), so each animates once.
 *   Media: iframes and videos can't move smoothly (a PDF repaints white), so
 *   each waits behind a dark placeholder of the same size (a faint page
 *   outline on near-black) and fades in once the page has landed.
 * Inline styles are cleared afterwards so the cards' CSS hover still works.
 */
export function stageDarkPage(content: HTMLElement | null) {
  if (!content) return;
  const elapsed = (performance.now() - stageFrom) / 1000;
  if (elapsed > popsAt) return;

  const heading = content.querySelector<HTMLElement>('[data-stagger="heading"]');
  const found = Array.from(content.querySelectorAll<HTMLElement>('[data-stagger="item"]'));
  // An item inside another (a card in a panel) rides with its outer one.
  const items = found.filter((el) => !found.some((o) => o !== el && o.contains(el)));
  (heading ? [heading, ...items] : items).forEach((el, i) => {
    const delay = Math.max(0, popsAt + Math.min(i, POP_SLOTS) * POP_STEP_SEC - elapsed);
    el.style.opacity = "0";
    Promise.all([
      animate(el, { opacity: [0, 1] }, { delay, duration: 0.08, ease: "easeOut" }),
      animate(
        el,
        { y: [10, 0], scale: [0.97, 1] },
        { delay, duration: 0.1, ease: MOTION_TOKENS.dark.ease },
      ),
    ]).then(() => {
      el.style.opacity = "";
      el.style.transform = "";
    });
  });

  // landsAt is measured from the page's mount, which is now.
  const fade = {
    delay: landsAt,
    duration: MOTION_TOKENS.dark.duration.fast,
    ease: "easeOut" as const,
  };
  content.querySelectorAll<HTMLElement>("iframe, video").forEach((media) => {
    const parent = media.offsetParent as HTMLElement | null;
    if (!parent) return; // not laid out: nothing to cover
    const hold = document.createElement("div");
    hold.setAttribute("aria-hidden", "true");
    hold.style.cssText = `position:absolute;left:${media.offsetLeft}px;top:${media.offsetTop}px;width:${media.offsetWidth}px;height:${media.offsetHeight}px;background:${NEAR_BLACK};pointer-events:none;display:flex;align-items:center;justify-content:center`;
    const sheet = document.createElement("div");
    sheet.style.cssText =
      "height:80%;aspect-ratio:1/1.414;max-width:80%;border:1px solid rgb(245 245 240 / 0.18)";
    hold.append(sheet);
    parent.append(hold);
    media.style.opacity = "0";
    animate(media, { opacity: [0, 1] }, fade);
    animate(hold, { opacity: [1, 0] }, fade).then(() => {
      hold.remove();
      media.style.opacity = "";
    });
  });
}

/** 1 when the change moves down the nav, -1 when it moves up. */
export const navDirection = (from: string, to: string) =>
  TABS.indexOf(to as (typeof TABS)[number]) > TABS.indexOf(from as (typeof TABS)[number])
    ? 1
    : -1;

// Inside setActiveTab, before React re-renders: the DOM still shows the old
// page, which is what the copy needs. Read-only on the store. Imported for
// this side effect by SliceTransition, which brings the new page in.
const unsubscribe = useUIStore.subscribe((s, prev) => {
  if (s.activeTab === prev.activeTab || isTravel()) return;
  if (useThemeStore.getState().theme !== "dark") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // The page SliceTransition is about to replace.
  const page = document.querySelector<HTMLElement>('[role="tabpanel"] > .dark-card');
  if (!page) return;
  if (usePerfStore.getState().tier === "low") return playFade(page);
  if (DARK_TAB_TRANSITION[s.activeTab] === "draw") {
    // Read by SliceTransition in the render this update triggers.
    rise = restingPose(0, deckHeight(page)).rotate;
    return playDraw(page, navDirection(prev.activeTab, s.activeTab));
  }
  playDeal(page);
});
// Dev: a hot reload would otherwise add a second listener (two transitions).
import.meta.hot?.dispose(unsubscribe);
