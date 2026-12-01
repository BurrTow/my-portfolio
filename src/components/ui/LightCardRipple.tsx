import { useEffect } from "react";
import { animate } from "framer-motion";
import { usePerfStore } from "@/store/usePerfStore";
import { MOTION_TOKENS } from "@/theme/motionTokens";

const SVG = "http://www.w3.org/2000/svg";
const RIPPLE_SEC = 0.5;

/**
 * One soft ripple inside `card`, from (x, y) in viewport px: a very faint
 * pale-blue disc and a thin ring (a cyan core on a soft blue band, so cyan
 * sits on blue; non-scaling stroke) growing to the card's farthest corner
 * and fading. Drawn in the card's .notched span, under the content and the
 * bottom bar, so the card's own shape clips it. Moved by its SVG transform;
 * removed when done. One per card at a time.
 */
function ripple(card: Element, x?: number, y?: number) {
  const shape = card.querySelector<HTMLElement>(".card-slash");
  if (!shape) return;
  shape.querySelector(":scope > .card-ripple")?.remove();
  const r = shape.getBoundingClientRect();
  // No entry point (keyboard focus): the card's centre.
  const ox = x === undefined ? r.width / 2 : x - r.left;
  const oy = y === undefined ? r.height / 2 : y - r.top;
  const R = Math.hypot(Math.max(ox, r.width - ox), Math.max(oy, r.height - oy));

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "card-ripple");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none";
  const at = document.createElementNS(SVG, "g");
  at.setAttribute("transform", `translate(${ox} ${oy})`);
  const grow = document.createElementNS(SVG, "g");
  for (const [fill, stroke, width] of [
    ["rgb(109 154 199 / 0.12)", "rgb(18 105 204 / 0.35)", 3],
    ["none", "#51eefc", 1],
  ] as const) {
    const c = document.createElementNS(SVG, "circle");
    c.setAttribute("r", "1");
    c.setAttribute("fill", fill);
    c.setAttribute("stroke", stroke);
    c.setAttribute("stroke-width", String(width));
    c.setAttribute("vector-effect", "non-scaling-stroke");
    grow.append(c);
  }
  at.append(grow);
  svg.append(at);
  shape.append(svg);

  const ease = MOTION_TOKENS.light.ease;
  Promise.all([
    animate(0, R, {
      duration: RIPPLE_SEC,
      ease,
      onUpdate: (s) => grow.setAttribute("transform", `scale(${s})`),
    }),
    animate(svg, { opacity: [1, 1, 0] }, { duration: RIPPLE_SEC, times: [0, 0.4, 1], ease: "easeOut" }),
  ]).then(() => svg.remove());
}

/**
 * Light only (rendered beside TarotFrame): the cards' entry ripple. One
 * delegated listener for every card (.card-pop: project, certificate, repo,
 * the About panels), so Card itself stays shared. It plays once per hover-in,
 * from where the mouse came in (a fine pointer only), or from the centre
 * when keyboard focus reaches the card; never on hover-out, never looping.
 * Nothing with reduced motion or on the low tier.
 */
export function LightCardRipple() {
  useEffect(() => {
    const off = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      usePerfStore.getState().tier === "low";
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches || off()) return;
      const card = (e.target as Element | null)?.closest?.(".card-pop");
      // Moving between the card's own children is not a new hover-in.
      if (!card || card.contains(e.relatedTarget as Node | null)) return;
      ripple(card, e.clientX, e.clientY);
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as Element | null;
      if (!el?.matches?.(":focus-visible") || off()) return;
      // The card, the repo link around it, or a button inside an About panel.
      const card = el.closest(".card-pop") ?? el.querySelector(":scope > .card-pop");
      if (!card || card.contains(e.relatedTarget as Node | null)) return;
      ripple(card);
    };

    const opts = { passive: true } as const;
    document.addEventListener("pointerover", onOver, opts);
    document.addEventListener("focusin", onFocus, opts);
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);
  return null;
}
