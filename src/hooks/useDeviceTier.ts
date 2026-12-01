import { useEffect } from "react";
import { usePerfStore, type PerfTier } from "@/store/usePerfStore";

/**
 * Cheap capability guess made before anything heavy renders.
 *
 * These signals are coarse and partly unavailable — deviceMemory is Chromium
 * only, hardwareConcurrency can be clamped for privacy, and neither says
 * anything about GPU or thermal state. So this is a starting bucket, not a
 * verdict: useFrameMonitor measures reality and corrects it.
 *
 * Thresholds:
 *   high — 8+ cores and (8GB+ RAM or unreported) on a non-mobile viewport
 *   mid  — 4+ cores, or a capable phone
 *   low  — anything less, or a small screen with few cores
 *   missing or invalid core count — high on a desktop (the frame monitor
 *     corrects it), mid on a phone
 * Brave's fingerprinting protection reports a random core count (from 2 up
 * to the real one, fixed for the session), so a 12-core desktop could land on
 * any tier; there the count is treated as missing.
 */
export function detectTier(): PerfTier {
  if (typeof navigator === "undefined") return "mid";

  // Privacy tools block or randomise both values, so anything that is not a
  // positive finite number counts as missing.
  const rawCores = navigator.hardwareConcurrency;
  const brave = "brave" in navigator;
  const cores = !brave && Number.isFinite(rawCores) && rawCores > 0 ? rawCores : 0;
  // Non-standard, Chromium-only; undefined elsewhere, so absence is not a fail.
  const rawMemory = (navigator as { deviceMemory?: number }).deviceMemory;
  const memory =
    typeof rawMemory === "number" && Number.isFinite(rawMemory) && rawMemory > 0
      ? rawMemory
      : undefined;
  const coarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia?.("(pointer: coarse)").matches;
  const smallScreen = typeof window !== "undefined" && window.innerWidth < 768;
  const isMobile = coarsePointer && smallScreen;

  // No usable signal: a desktop starts high and the frame monitor corrects it.
  if (cores === 0) return isMobile || smallScreen ? "mid" : "high";
  if (cores <= 2 || (memory !== undefined && memory <= 2)) return "low";
  if (cores >= 8 && (memory === undefined || memory >= 8) && !isMobile) {
    return "high";
  }
  if (cores >= 4) return "mid";
  return "low";
}

/**
 * Applies the static guess once on mount. Runs before anything heavy renders;
 * `useFrameMonitor` corrects it afterwards from real frame times.
 */
export function useDeviceTier() {
  const setTier = usePerfStore((s) => s.setTier);
  useEffect(() => {
    setTier(detectTier());
  }, [setTier]);
}
