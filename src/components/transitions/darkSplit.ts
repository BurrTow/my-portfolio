import { animate } from "framer-motion";
import { useUIStore } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";
import { usePerfStore } from "@/store/usePerfStore";
import { isTravel } from "@/components/transitions/tabChangeKind";
import {
  DARK_SPLIT_ANGLE_DEG,
  DARK_SPLIT_EASE,
  DARK_SPLIT_FADE_SEC,
  DARK_SPLIT_SEC,
} from "@/theme/darkMotion";

const RED = "#D6001C";
const NEAR_BLACK = "#0E0E10";
const LINE_PX = 3;

/**
 * Inert copy of the whole screen as it is right now: nav rail with the old
 * active tab, header buttons, background slab, content at its scroll offset.
 * Media becomes a dark placeholder of the same size (nothing reloads or plays
 * twice), the stripe drift is frozen where it is, and ids are stripped.
 */
function copyScreen(root: HTMLElement) {
  const copy = root.cloneNode(true) as HTMLElement;

  const media = root.querySelectorAll<HTMLElement>("iframe, video");
  copy.querySelectorAll<HTMLElement>("iframe, video").forEach((el, i) => {
    const r = media[i].getBoundingClientRect();
    const box = document.createElement("div");
    box.className = el.className;
    box.style.cssText = `display:${getComputedStyle(media[i]).display === "inline" ? "inline-block" : "block"};width:${r.width}px;height:${r.height}px;background:${NEAR_BLACK}`;
    el.replaceWith(box);
  });

  const drift = root.querySelectorAll<HTMLElement>(".animate-stripe-drift");
  copy.querySelectorAll<HTMLElement>(".animate-stripe-drift").forEach((el, i) => {
    el.style.transform = getComputedStyle(drift[i]).transform;
    el.classList.remove("animate-stripe-drift");
  });

  copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copy.removeAttribute("id");
  // In-flow content sits at the page's scroll offset; fixed parts (nav,
  // buttons, background) resolve against the half, which is the viewport.
  copy.style.cssText = `position:absolute;top:${-window.scrollY}px;left:${-window.scrollX}px;width:${document.documentElement.clientWidth}px;margin:0`;
  return copy;
}

/**
 * Dark nav tab change, whole screen: the old screen's copy is cut along an
 * angled seam through the middle of the viewport, and the top half slides
 * left, the bottom half right, revealing the real new screen underneath.
 * Low tier fades the single copy out instead.
 *
 * The copy sits in a fixed, clipped layer above everything (z-50), so the
 * real tree, scroll height and scrollbars never change. Removes itself when
 * done.
 */
function play(root: HTMLElement, low: boolean) {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText =
    "position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  // A transform from the start makes each half the containing block for the
  // copy's fixed parts, so they never jump when the slide begins.
  const half = (clip: string) => {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;inset:0;overflow:hidden;isolation:isolate;transform:translateX(0);clip-path:${clip}`;
    el.append(copyScreen(root));
    layer.append(el);
    return el;
  };

  if (low) {
    const el = half("none");
    animate(el, { opacity: 0 }, { duration: DARK_SPLIT_FADE_SEC, ease: "easeOut" }).then(
      () => layer.remove(),
    );
    return;
  }

  // Seam through the viewport's middle, rising to the right.
  const rise = (vw * Math.tan((DARK_SPLIT_ANGLE_DEG * Math.PI) / 180)) / 2;
  const yL = vh / 2 + rise;
  const yR = vh / 2 - rise;
  const halves = [
    {
      x: -vw,
      clip: `polygon(0 0, 100% 0, 100% ${yR}px, 0 ${yL}px)`,
      line: `polygon(0 ${yL - LINE_PX}px, 100% ${yR - LINE_PX}px, 100% ${yR}px, 0 ${yL}px)`,
    },
    {
      x: vw,
      clip: `polygon(0 ${yL}px, 100% ${yR}px, 100% 100%, 0 100%)`,
      line: `polygon(0 ${yL}px, 100% ${yR}px, 100% ${yR + LINE_PX}px, 0 ${yL + LINE_PX}px)`,
    },
  ];

  const runs = halves.map(({ x, clip, line }) => {
    const el = half(clip);
    // Red edge along the seam, inside this half's clip.
    const edge = document.createElement("div");
    edge.style.cssText = `position:absolute;inset:0;z-index:100;background:${RED};clip-path:${line}`;
    el.append(edge);
    return animate(el, { x }, { duration: DARK_SPLIT_SEC, ease: DARK_SPLIT_EASE });
  });
  Promise.all(runs).then(() => layer.remove());
}

// Inside setActiveTab, before React re-renders: the DOM still shows the old
// screen, which is what the copy needs. Read-only on the store. Imported for
// this side effect by SliceTransition, which pops the new content in.
const unsubscribe = useUIStore.subscribe((s, prev) => {
  if (s.activeTab === prev.activeTab || isTravel()) return;
  if (useThemeStore.getState().theme !== "dark") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.getElementById("root");
  if (root) play(root, usePerfStore.getState().tier === "low");
});
// Dev: a hot reload would otherwise add a second listener (two splits).
import.meta.hot?.dispose(unsubscribe);
