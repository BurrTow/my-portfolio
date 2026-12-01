import { animate, type AnimationPlaybackControls } from "framer-motion";
import { TABS, useUIStore } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { isTravel } from "@/components/transitions/tabChangeKind";
import { headingContainer } from "@/theme/motion";
import {
  DARK_CARD_FADE_SEC,
  DARK_PULL_SEATED,
  DARK_SLIDE_DELAY,
  DARK_SLIDE_SEC,
  restingPose,
} from "@/theme/darkMotion";

const NEAR_BLACK = "#0E0E10";
/** How far each card's fill and edges reach past the content, as in CSS. */
const bleed = () => (window.matchMedia("(min-width: 768px)").matches ? 16 : 8);

/**
 * PULL timeline (desktop), ms from the tab being set; the new page mounts
 * about a frame (16ms) later. The new page's own path is darkPullVariants':
 *   0-150    the old page's copy tucks back out of the way: it shrinks to
 *            0.94 and drops onto the top resting card's pose, accelerating
 *   150-190  it fades into the top resting card under it, and is removed;
 *            the deck is page + 2 resting cards again
 *   30-170   the new page, carrying its content, slides out from behind the
 *            deck to the side, the nav's way
 *   170-230  it lifts toward the viewer and moves in front of the deck
 *            mid-lift (200)
 *   230-370  it travels over the deck to the front, fully in view
 *   370-430  it seats with a tiny press, then rests at transform: none
 *   430      seated: the title, hidden until now, starts its letter reveal
 *            (20ms a letter, 0.31s each; ~0.9s for a 12-letter title)
 *   500-655  each card or panel pops in, 15ms apart, after the title
 *   ~430-530 iframes and videos fade in over their placeholders
 * Moving elements: the old page's copy and the new page. The resting cards
 * hold still (RestingDeck reads deckBusy).
 *
 * SLIDE timeline (below 768px or touch):
 *   0-180    the old page's copy slides out to the side and fades
 *   ~76-296  the new page slides in from the other side
 *   ~296     seated: the title starts its letter reveal
 *   ~366-~520 cards and panels pop in, 22ms apart; ~296-446 media fades in
 */
const TUCK_SEC = 0.15;
const TUCK: [number, number, number, number] = [0.55, 0, 1, 0.45];
const COPY_FADE = { delay: 0.15, duration: 0.04 };
/**
 * Pops and media fade per transition: when the pops start, their spacing,
 * how many get their own slot, each pop's fade and move, and the media fade
 * (all seconds).
 */
/** When the new page has seated, seconds from the tab being set. */
const PULL_SEATED = DARK_PULL_SEATED;
const SLIDE_SEATED = DARK_SLIDE_DELAY + DARK_SLIDE_SEC + 0.016;
/** The cards follow the title by this much, so the title leads. */
const AFTER_TITLE = 0.07;
const PULL_STAGE = {
  at: PULL_SEATED + AFTER_TITLE,
  step: 0.015,
  slots: 5,
  fade: 0.07,
  move: 0.08,
  media: 0.1,
};
const SLIDE_STAGE = {
  at: SLIDE_SEATED + AFTER_TITLE,
  step: 0.022,
  slots: 6,
  fade: 0.08,
  move: 0.09,
  media: MOTION_TOKENS.dark.duration.fast,
};
const SLIDE_OUT_SEC = 0.18;

/** The new page's pops and media fade, set by the transition that started. */
let stageFrom = -Infinity;
let stage = PULL_STAGE;
let seatedAt = PULL_SEATED;
/** Shows the title now, finished, if a transition is cut short. */
let finishTitle: (() => void) | null = null;
/** Media fades in this long after the new page mounts. */
let landsAt = 0;
/** How far the pull slides the new page out: 35% of the page's width. */
let pullOut = 0;
export const pullDistance = () => pullOut;
/** Until when a pull owns the deck (RestingDeck holds still meanwhile). */
let busyUntil = 0;
export const deckBusy = () => performance.now() < busyUntil;

/** The tab panel's height: what the deck's cards are sized and tilted by. */
const deckHeight = (el: HTMLElement) => (el.parentElement ?? el).offsetHeight;

/**
 * Inert copy of `el` as it is right now. Media becomes a placeholder of the
 * same size in `fill` (nothing reloads or plays twice) and ids are stripped.
 * Light's flip (lightFlip.ts) passes a light fill.
 */
export function copyOf(el: HTMLElement, fill = NEAR_BLACK) {
  const copy = el.cloneNode(true) as HTMLElement;
  const media = el.querySelectorAll<HTMLElement>("iframe, video");
  copy.querySelectorAll<HTMLElement>("iframe, video").forEach((m, i) => {
    const r = media[i].getBoundingClientRect();
    const box = document.createElement("div");
    box.className = m.className;
    box.style.cssText = `display:${getComputedStyle(media[i]).display === "inline" ? "inline-block" : "block"};width:${r.width}px;height:${r.height}px;background:${fill}`;
    m.replaceWith(box);
  });
  copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copy.removeAttribute("id");
  return copy;
}

/**
 * The old page, card edges and all, cut to the viewport so the moving box
 * stays screen-sized however long the page is, in a fixed layer at z 5:
 * over the resting cards (1-2) and the page (4). Its pivot is the card's
 * top-right corner, like the resting cards'.
 */
function pageCopy(page: HTMLElement) {
  const r = page.getBoundingClientRect();
  const b = bleed();
  const top = Math.max(r.top - b, 0);
  const height = Math.min(r.bottom + b, window.innerHeight) - top;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText = "position:fixed;inset:0;z-index:5;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  const box = document.createElement("div");
  box.style.cssText = `position:absolute;left:${r.left - b}px;top:${top}px;width:${r.width + 2 * b}px;height:${height}px;transform-origin:${r.width + 2 * b}px ${r.top - b - top}px;will-change:transform,opacity`;
  const copy = copyOf(page);
  copy.style.cssText += `;position:absolute;top:${r.top - top}px;left:${b}px;width:${r.width}px;margin:0;opacity:1;transform:none`;
  box.append(copy);
  layer.append(box);
  return { layer, box };
}

/**
 * Desktop: the old page tucks back onto the top resting pose and fades into
 * the resting card already there, while SliceTransition pulls the new page
 * out from behind the deck (darkPullVariants). The copy stays in front of
 * everything until the new page has moved in front of the deck, so that move
 * is never seen. Times are from the copy, which starts a frame before the
 * new page mounts; animations, not timers, so nothing can be left running.
 */
function playPull(page: HTMLElement) {
  stageFrom = performance.now();
  busyUntil = stageFrom + DARK_PULL_SEATED * 1000;
  stage = PULL_STAGE;
  seatedAt = PULL_SEATED;
  landsAt = DARK_PULL_SEATED - 0.016;
  // Read by SliceTransition in the render this update triggers.
  pullOut = 0.35 * page.offsetWidth;

  const { layer, box } = pageCopy(page);
  animate(box, { ...restingPose(0, deckHeight(page)), scale: 0.94 }, { duration: TUCK_SEC, ease: TUCK });
  animate(box, { opacity: 0 }, { ...COPY_FADE, ease: "easeIn" }).then(() => layer.remove());
}

/**
 * Below 768px or on touch: no deck to pull from. The old page slides out to
 * the side away from the new one and fades; SliceTransition slides the new
 * page in (darkSlideVariants). `dir`: 1 moving down the nav, -1 moving up.
 */
function playSlide(page: HTMLElement, dir: number) {
  stageFrom = performance.now();
  stage = SLIDE_STAGE;
  seatedAt = SLIDE_SEATED;
  landsAt = DARK_SLIDE_DELAY + DARK_SLIDE_SEC;

  const { layer, box } = pageCopy(page);
  animate(
    box,
    { x: -dir * 0.6 * box.offsetWidth, opacity: 0 },
    { duration: SLIDE_OUT_SEC, ease: TUCK },
  ).then(() => layer.remove());
}

/** Low tier: the old page's copy fades out over the swapped-in new page. */
function playFade(page: HTMLElement) {
  const { layer, box } = pageCopy(page);
  animate(box, { opacity: 0 }, { duration: DARK_CARD_FADE_SEC, ease: "easeOut" }).then(() =>
    layer.remove(),
  );
}

/**
 * Ref of the new page in a pull or slide, so it runs once the page has
 * mounted; does nothing unless one has just started.
 *   Pops: the data-stagger="heading" element, then each data-stagger="item"
 *   (Card, Panel), 22ms apart, while the page is still settling. The tabs
 *   skip their own stagger meanwhile (tabStagger.ts), so each animates once.
 *   Media: iframes and videos can't move smoothly (a PDF repaints white), so
 *   each waits behind a dark placeholder of the same size (a faint page
 *   outline on near-black) and fades in once the page has landed.
 * Inline styles are cleared afterwards so the cards' CSS hover still works.
 */
export function stageDarkPage(content: HTMLElement | null) {
  if (!content) return;
  const elapsed = (performance.now() - stageFrom) / 1000;
  if (elapsed > stage.at) return;

  const heading = content.querySelector<HTMLElement>('[data-stagger="heading"]');
  const found = Array.from(content.querySelectorAll<HTMLElement>('[data-stagger="item"]'));
  // An item inside another (a card in a panel) rides with its outer one.
  const items = found.filter((el) => !found.some((o) => o !== el && o.contains(el)));
  if (heading) revealTitle(heading, elapsed);
  // The title has its own reveal; the cards and panels follow it.
  items.forEach((el, i) => {
    const delay = Math.max(0, stage.at + Math.min(i, stage.slots) * stage.step - elapsed);
    el.style.opacity = "0";
    Promise.all([
      animate(el, { opacity: [0, 1] }, { delay, duration: stage.fade, ease: "easeOut" }),
      animate(
        el,
        { y: [10, 0], scale: [0.97, 1] },
        { delay, duration: stage.move, ease: MOTION_TOKENS.dark.ease },
      ),
    ]).then(() => {
      el.style.opacity = "";
      el.style.transform = "";
    });
  });

  // landsAt is measured from the page's mount, which is now.
  const fade = {
    delay: landsAt,
    duration: stage.media,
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

/**
 * Phones and touch screens get the slide instead of the pull: the deck is
 * hidden below 768px, and a touch screen has no pointer to read it by.
 * SliceTransition asks the same question in the same update.
 */
export const isCompact = () =>
  window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;

/** Dark: a little quicker than the title reveal's usual 0.42s per letter. */
const TITLE_SEC = 0.31;
const { staggerChildren } = (
  headingContainer.enter as { transition: { staggerChildren: number } }
).transition;

/**
 * The title's letter reveal, held until the page has seated so it can be
 * seen: the heading stays at opacity 0 (no layout change, still read by
 * screen readers) while the card moves, then its letters wipe up from the
 * baseline one by one, as the usual reveal does, on the dark ease-out. The
 * heading skipped its own reveal on mount (tabStagger.ts). Anything that cuts
 * the transition short finishes it at once, so it never stays hidden.
 */
function revealTitle(heading: HTMLElement, elapsed: number) {
  finishTitle?.();
  const at = Math.max(0, seatedAt - elapsed);
  const letters = Array.from(
    heading.querySelectorAll<HTMLElement>("h2 > span[aria-hidden] > span"),
  );
  heading.style.opacity = "0";
  const runs: AnimationPlaybackControls[] = letters.map((letter, i) => {
    animate(letter, { y: "120%", opacity: 0 }, { duration: 0 });
    return animate(
      letter,
      { y: ["120%", "0%"], opacity: [0, 1] },
      { delay: at + i * staggerChildren, duration: TITLE_SEC, ease: MOTION_TOKENS.dark.easeExit },
    );
  });
  // Shown at the seat, as its first letter starts.
  runs.push(animate(heading, { opacity: [0, 1] }, { delay: at, duration: 0.001 }));

  const finish = () => {
    runs.forEach((run) => run.complete());
    heading.style.opacity = "";
    if (finishTitle === finish) finishTitle = null;
  };
  finishTitle = finish;
  Promise.all(runs).then(finish);
}

/**
 * Dev only: the page's scroll size before, during and after a dark tab
 * change. The new page may be longer or shorter, so the size may change;
 * what must never happen is the transition itself pushing it past both the
 * before and the after size.
 */
function watchScrollSize() {
  const root = document.documentElement;
  const size = () => [root.scrollWidth, root.scrollHeight];
  const [w0, h0] = size();
  let [wMax, hMax] = [w0, h0];
  const start = performance.now();
  const tick = () => {
    const [w, h] = size();
    wMax = Math.max(wMax, w);
    hMax = Math.max(hMax, h);
    if (performance.now() - start < 800) return void requestAnimationFrame(tick);
    console.info(`[dark tab change] scroll size ${w0}x${h0} -> ${w}x${h} (largest during: ${wMax}x${hMax})`);
    if (wMax > Math.max(w0, w) || hMax > Math.max(h0, h)) {
      console.warn("[dark tab change] the transition extended the page's scroll size");
    }
  };
  requestAnimationFrame(tick);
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
  if (s.activeTab === prev.activeTab) return;
  // A new tab change, travel included, never leaves a title hidden.
  finishTitle?.();
  if (isTravel()) return;
  if (useThemeStore.getState().theme !== "dark") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // The page SliceTransition is about to replace.
  const page = document.querySelector<HTMLElement>('[role="tabpanel"] > .dark-card');
  if (!page) return;
  if (import.meta.env.DEV) watchScrollSize();
  if (usePerfStore.getState().tier === "low") return playFade(page);
  if (isCompact()) return playSlide(page, navDirection(prev.activeTab, s.activeTab));
  playPull(page);
});
// Nor does a theme toggle mid-transition.
const unsubscribeTheme = useThemeStore.subscribe(() => finishTitle?.());
// Dev: a hot reload would otherwise add a second listener (two transitions).
import.meta.hot?.dispose(() => {
  unsubscribe();
  unsubscribeTheme();
});
