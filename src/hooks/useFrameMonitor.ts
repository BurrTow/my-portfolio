import { useEffect } from "react";
import { usePerfStore } from "@/store/usePerfStore";
import { useUIStore } from "@/store/useUIStore";
import { useThemeStore } from "@/store/useThemeStore";

/**
 * Settle window after monitoring is enabled.
 *
 * Gating on the intro is not sufficient on its own: the moment it ends is the
 * busiest of the whole session — the tab wipe plays and, on desktop, the map
 * mounts. Sampling straight away measures that burst rather than the device,
 * and downgrades machines that then hold a steady 60fps. This covers the
 * handover so measurement starts once the page is actually idle.
 */
const WARMUP_MS = 1500;
const SAMPLE_MS = 3000;
/** ~40fps. Above this per frame and the device is not keeping up. */
const SLOW_FRAME_MS = 25;
/** Fraction of slow frames in a window that counts as "consistently" slow. */
const SLOW_RATIO = 0.35;
/** At most this fraction of slow frames in a window counts as recovered. */
const SMOOTH_RATIO = 0.05;
const WINDOW = 45;
/**
 * Frames this soon after a tab change, the map opening or closing, a theme
 * switch or a return to the tab are not sampled: those transitions are the
 * busiest moments of the session (the light flip runs 760ms), not the
 * device's steady state, and judging by them downgraded capable machines.
 */
const QUIET_MS = 900;
/** One full recovery's worth of steps (low -> the guess -> backdrop back on). */
const MAX_UPGRADES = 2;

/**
 * Watches real frame times for a few seconds after load and downgrades if the
 * device is not keeping up, correcting whatever the static guess assumed.
 * After a downgrade it keeps watching, and if the frames recover it steps
 * back up, at most once per session and never past the guess, so the tier
 * cannot see-saw.
 *
 * Records timestamps only. Reading layout per frame (getBoundingClientRect and
 * friends) forces reflow and starves the very loop doing the measuring, which
 * makes a healthy page look slow and can trigger a downgrade that is purely an
 * artefact of observing it.
 *
 * Judges by the proportion of slow frames rather than a mean: one stall while
 * fonts land should not condemn the device, but a third of frames missing
 * their budget is a real problem.
 */
export function useFrameMonitor(enabled = true) {
  const downgrade = usePerfStore((s) => s.downgrade);
  const upgrade = usePerfStore((s) => s.upgrade);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    let raf = 0;
    let last = performance.now();
    const mounted = last;
    let recent: number[] = [];
    let quietUntil = mounted + WARMUP_MS;
    let upgrades = 0;
    let stopped = false;

    const quiet = () => {
      quietUntil = performance.now() + QUIET_MS;
      recent = [];
    };
    // Read-only on both stores.
    const unwatchUI = useUIStore.subscribe((s, prev) => {
      if (s.navSeq !== prev.navSeq || s.activeTab !== prev.activeTab || s.mapOpen !== prev.mapOpen) {
        quiet();
      }
    });
    const unwatchTheme = useThemeStore.subscribe(quiet);
    document.addEventListener("visibilitychange", quiet);

    const tick = (now: number) => {
      const delta = now - last;
      last = now;

      if (now >= quietUntil) {
        recent.push(delta);
        if (recent.length > WINDOW) recent.shift();

        if (recent.length === WINDOW) {
          const ratio = recent.filter((d) => d > SLOW_FRAME_MS).length / WINDOW;
          if (ratio >= SLOW_RATIO) {
            downgrade();
            // Start a fresh window so one bad patch cannot cascade through
            // several downgrades before the change has had time to take effect.
            recent = [];
          } else if (
            ratio <= SMOOTH_RATIO &&
            upgrades < MAX_UPGRADES &&
            usePerfStore.getState().downgraded
          ) {
            upgrade();
            upgrades++;
            recent = [];
          }
        }
      }

      const sampling = now - mounted < WARMUP_MS + SAMPLE_MS;
      const recovering = usePerfStore.getState().downgraded && upgrades < MAX_UPGRADES;
      if (!stopped && (sampling || recovering)) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      unwatchUI();
      unwatchTheme();
      document.removeEventListener("visibilitychange", quiet);
    };
  }, [enabled, downgrade, upgrade]);
}
