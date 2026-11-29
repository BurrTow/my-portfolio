import { animate } from "framer-motion";
import {
  DARK_SPLIT_ANGLE_DEG,
  DARK_SPLIT_EASE,
  DARK_SPLIT_SEC,
} from "@/theme/darkMotion";

const RED = "#D6001C";
const LINE_PX = 3;

/**
 * Dark nav tab change: draws the outgoing content `el` as two inert DOM
 * snapshots, cut along an angled seam through the middle of its visible part,
 * and slides the top one left and the bottom one right over the new page.
 *
 * Snapshots, not a second React render: a second mount would reset tab state
 * (an open project) and replay every entrance animation. They sit in a
 * fixed, clipped layer under the nav (z-20) and header buttons, so the real
 * tree, scroll height and scrollbars never change. Each half is only
 * viewport-tall, so the moving layers stay small. Removes itself when done.
 */
export function playDarkSplit(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const top = Math.max(r.top, 0);
  const bottom = Math.min(r.bottom, vh);
  if (bottom <= top) return; // nothing of it on screen

  // Seam in viewport coordinates, rising to the right.
  const mid = (top + bottom) / 2;
  const rise = (r.width * Math.tan((DARK_SPLIT_ANGLE_DEG * Math.PI) / 180)) / 2;
  const yL = mid + rise;
  const yR = mid - rise;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText =
    "position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  // Each half travels until it is fully off screen (about the content width on
  // a phone, more where the column sits in the middle of a wide screen).
  const halves = [
    {
      x: -r.right,
      clip: `polygon(0 0, 100% 0, 100% ${yR}px, 0 ${yL}px)`,
      line: `polygon(0 ${yL - LINE_PX}px, 100% ${yR - LINE_PX}px, 100% ${yR}px, 0 ${yL}px)`,
    },
    {
      x: window.innerWidth - r.left,
      clip: `polygon(0 ${yL}px, 100% ${yR}px, 100% 100%, 0 100%)`,
      line: `polygon(0 ${yL}px, 100% ${yR}px, 100% ${yR + LINE_PX}px, 0 ${yL + LINE_PX}px)`,
    },
  ];

  const runs = halves.map(({ x, clip, line }) => {
    const half = document.createElement("div");
    half.style.cssText = `position:absolute;top:0;left:${r.left}px;width:${r.width}px;height:${vh}px;overflow:hidden;clip-path:${clip}`;

    const copy = el.cloneNode(true) as HTMLElement;
    // Inert copy: no duplicate ids for aria lookups, and no reloading frame
    // (a cloned iframe would paint blank white while it loads).
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.querySelectorAll("iframe").forEach((f) => {
      f.removeAttribute("src");
      f.style.visibility = "hidden";
    });
    // The original may already carry the exit's inline styles.
    copy.style.cssText += `;position:absolute;top:${r.top}px;left:0;width:${r.width}px;margin:0;opacity:1;transform:none`;

    // Red edge along the seam, inside this half's clip.
    const edge = document.createElement("div");
    edge.style.cssText = `position:absolute;inset:0;z-index:1;background:${RED};clip-path:${line}`;

    half.append(copy, edge);
    layer.append(half);
    return animate(half, { x }, { duration: DARK_SPLIT_SEC, ease: DARK_SPLIT_EASE });
  });

  Promise.all(runs).then(() => layer.remove());
}
