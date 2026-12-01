import { useEffect, type RefObject } from "react";
import { useSpring } from "framer-motion";
import { MOTION_TOKENS } from "@/theme/motionTokens";

const { stiffness, damping, mass } = MOTION_TOKENS.light.spring as {
  stiffness: number;
  damping: number;
  mass: number;
};
const SPRING = { stiffness, damping, mass };
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Light only: where the mouse is over the blue panel (`panel`, the xl split),
 * -1..1 from the panel's centre on each axis, on the light spring; 0 while it
 * is anywhere else, so the stripes and bubbles ease back. The panel's left
 * edge is slanted (--split-angle, as its clip-path), so "over it" follows
 * that edge. One passive mouse-only listener; the panel is measured on
 * resize only; no React state per move. Does nothing unless `live`.
 */
export function useLightPanelParallax(panel: RefObject<HTMLElement | null>, live: boolean) {
  const nx = useSpring(0, SPRING);
  const ny = useSpring(0, SPRING);

  useEffect(() => {
    const el = panel.current;
    if (!live || !el) return;

    let rect = el.getBoundingClientRect();
    let slope = 0;
    const measure = () => {
      rect = el.getBoundingClientRect();
      slope = Math.tan((parseFloat(getComputedStyle(el).getPropertyValue("--split-angle")) * Math.PI) / 180) || 0;
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);

    const rest = () => {
      nx.set(0);
      ny.set(0);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const over =
        rect.width > 0 &&
        e.clientX <= rect.right &&
        e.clientX >= rect.left + (e.clientY - rect.top) * slope;
      if (!over) return rest();
      nx.set(clamp((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)));
      ny.set(clamp((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)));
    };

    const opts = { passive: true } as const;
    const html = document.documentElement;
    window.addEventListener("pointermove", onMove, opts);
    html.addEventListener("pointerleave", rest, opts);
    window.addEventListener("blur", rest, opts);
    return () => {
      watch.disconnect();
      window.removeEventListener("pointermove", onMove);
      html.removeEventListener("pointerleave", rest);
      window.removeEventListener("blur", rest);
      rest();
    };
  }, [panel, live, nx, ny]);

  return { nx, ny };
}
