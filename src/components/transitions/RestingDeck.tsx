import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect, useLayoutEffect, useRef } from "react";
import { TABS, useUIStore, type TabId } from "@/store/useUIStore";
import { usePerfStore } from "@/store/usePerfStore";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { MOTION_TOKENS } from "@/theme/motionTokens";
import { DARK_TAB_TRANSITION, deckPose, restingPose } from "@/theme/darkMotion";
import { deckBusy } from "@/components/transitions/darkCards";

const { stiffness, damping, mass } = MOTION_TOKENS.dark.spring as {
  stiffness: number;
  damping: number;
  mass: number;
};
const SPRING = { stiffness, damping, mass };

/** Parallax reach toward the cursor: [px of shift, degrees of extra tilt]. */
const NEAR_SWAY = [4, 0.25];
const FAR_SWAY = [8, 0.5];
/** Nav hover peek of the top card, px: draw slides it out of the deck's
 * bottom (or top, moving up the nav); deal toward the side it deals from. */
const PEEK = { draw: [2, 6], deal: [6, 2] } as const;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const NAV_TAB = '[id^="tab-desktop-"]';

/**
 * Dark only: the deck's two resting cards (DeckCard spans) behind the page.
 * Each sits on a sway wrapper: darkCards.ts owns the DeckCard itself (its
 * pose, and the draw and deal), the wrapper only adds a small parallax
 * toward the cursor and, on the top card, a peek while a nav item is
 * hovered or focused. The page card in front never moves.
 *
 * Their tilt depends on the page's height (restingPose), so they are posed
 * whenever the tab panel changes size: once per tab or content change, never
 * per frame. Hidden below md, where they would cost readable space.
 *
 * Sway and peek: desktop mouse and the high tier only; static on touch, the
 * low tier and reduced motion. Frozen while the map is open and while a
 * transition moves the cards. Listeners are passive and read-only (no
 * preventDefault, no stopPropagation, no capture), so the carousel, the
 * lightbox and every card's own hover are unaffected. Over an iframe the page
 * gets no pointer events, so the deck holds where it was and springs on from
 * there once the pointer is back.
 */
export function RestingDeck() {
  const nearCard = useRef<HTMLSpanElement>(null);
  const farCard = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const panel = nearCard.current?.parentElement?.parentElement;
    if (!panel) return;
    const pose = () => {
      const h = panel.offsetHeight;
      if (nearCard.current) nearCard.current.style.transform = deckPose(restingPose(0, h));
      if (farCard.current) farCard.current.style.transform = deckPose(restingPose(1, h));
    };
    pose();
    const watch = new ResizeObserver(pose);
    watch.observe(panel);
    return () => watch.disconnect();
  }, []);

  // Cursor offset from the content area's centre, -1..1, and the peek in px.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const peekX = useMotionValue(0);
  const peekY = useMotionValue(0);
  const sx = useSpring(px, SPRING);
  const sy = useSpring(py, SPRING);
  const kx = useSpring(peekX, SPRING);
  const ky = useSpring(peekY, SPRING);
  const nearX = useTransform([sx, kx], ([s, k]: number[]) => s * NEAR_SWAY[0] + k);
  const nearY = useTransform([sy, ky], ([s, k]: number[]) => s * NEAR_SWAY[0] + k);
  const nearTilt = useTransform(sx, (s) => s * NEAR_SWAY[1]);
  const farX = useTransform(sx, (s) => s * FAR_SWAY[0]);
  const farY = useTransform(sy, (s) => s * FAR_SWAY[0]);
  const farTilt = useTransform(sx, (s) => s * FAR_SWAY[1]);

  const tier = usePerfStore((s) => s.tier);
  const reducedMotion = usePrefersReducedMotion();
  const live = tier === "high" && !reducedMotion;

  useEffect(() => {
    const panel = farCard.current?.parentElement?.parentElement;
    if (!live || !panel || !window.matchMedia("(pointer: fine)").matches) return;

    // Measured on resize only, never inside the move handler.
    let rect = panel.getBoundingClientRect();
    const watch = new ResizeObserver(() => {
      rect = panel.getBoundingClientRect();
    });
    watch.observe(panel);

    const frozen = () => useUIStore.getState().mapOpen || deckBusy();
    const rest = () => {
      px.set(0);
      py.set(0);
      peekX.set(0);
      peekY.set(0);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || frozen()) return;
      px.set(clamp((e.clientX - rect.left - rect.width / 2) / (rect.width / 2)));
      py.set(clamp((e.clientY - window.innerHeight / 2) / (window.innerHeight / 2)));
    };
    // The top card peeks toward the move the hovered (or focused) nav tab
    // would play; anything that is not a nav tab puts it back.
    const peekFor = (target: EventTarget | null) => {
      const tab = (target as Element | null)?.closest?.(NAV_TAB)?.id.slice(
        "tab-desktop-".length,
      ) as TabId | undefined;
      const active = useUIStore.getState().activeTab;
      if (!tab || tab === active || frozen()) {
        peekX.set(0);
        peekY.set(0);
        return;
      }
      const dir = TABS.indexOf(tab) > TABS.indexOf(active) ? 1 : -1;
      const [x, y] = PEEK[DARK_TAB_TRANSITION[tab]];
      peekX.set(x);
      peekY.set(y * dir);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "mouse") peekFor(e.target);
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as Element | null;
      peekFor(el?.matches?.(":focus-visible") ? el : null);
    };
    const onBlurOut = () => peekFor(null);
    // Once its tab is chosen the hovered item is the active one: no peek.
    const unsubscribe = useUIStore.subscribe((s, prev) => {
      if (s.activeTab !== prev.activeTab) peekFor(null);
    });

    const opts = { passive: true } as const;
    const html = document.documentElement;
    window.addEventListener("pointermove", onMove, opts);
    document.addEventListener("pointerover", onOver, opts);
    document.addEventListener("focusin", onFocus, opts);
    document.addEventListener("focusout", onBlurOut, opts);
    html.addEventListener("pointerleave", rest, opts);
    window.addEventListener("blur", rest, opts);
    return () => {
      watch.disconnect();
      unsubscribe();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlurOut);
      html.removeEventListener("pointerleave", rest);
      window.removeEventListener("blur", rest);
      rest();
    };
  }, [live, px, py, peekX, peekY]);

  return (
    <>
      <motion.span
        aria-hidden
        className="deck-sway hidden md:block"
        style={{ x: farX, y: farY, rotate: farTilt, zIndex: 1 }}
      >
        <span ref={farCard} data-deck={2} className="dark-deck-card" />
      </motion.span>
      <motion.span
        aria-hidden
        className="deck-sway hidden md:block"
        style={{ x: nearX, y: nearY, rotate: nearTilt, zIndex: 2 }}
      >
        <span ref={nearCard} data-deck={1} className="dark-deck-card" />
      </motion.span>
    </>
  );
}
