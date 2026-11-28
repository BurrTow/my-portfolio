import { create } from "zustand";

/**
 * Coarse capability bucket. A starting guess from `detectTier`, which
 * `useFrameMonitor` may later override downward — never upward, since a device
 * that has already missed frames is not going to earn them back.
 *
 * The tier only takes effects away (parallax, hover, the travel zoom). It never
 * hides the map or its pins: the inputs are unreliable — Brave's fingerprinting
 * protection alters the core count — and the map is navigation, not decoration.
 */
export type PerfTier = "high" | "mid" | "low";

/**
 * Capability flags, degraded independently rather than as one switch. The
 * drifting stripe backdrop behind the whole site is the only one.
 */
export interface PerfFlags {
  backgroundFx: boolean;
}

const FLAGS_BY_TIER: Record<PerfTier, PerfFlags> = {
  high: { backgroundFx: true },
  mid: { backgroundFx: true },
  low: { backgroundFx: false },
};

interface PerfState extends PerfFlags {
  tier: PerfTier;
  /** True once the runtime frame monitor has overridden the static guess. */
  downgraded: boolean;
  /** Replaces every flag with that tier's defaults. Used for the initial
   * guess and by the dev-only `__setTier` handle. */
  setTier: (tier: PerfTier) => void;
  /** Drops the backdrop, then the map's motion. No-op once at low. */
  downgrade: () => void;
}

export const usePerfStore = create<PerfState>((set, get) => ({
  tier: "high",
  downgraded: false,
  ...FLAGS_BY_TIER.high,
  setTier: (tier) => set({ tier, ...FLAGS_BY_TIER[tier] }),
  downgrade: () => {
    const s = get();
    if (s.backgroundFx) return set({ backgroundFx: false, downgraded: true });
    if (s.tier !== "low") return set({ tier: "low", downgraded: true });
  },
}));

// Dev-only handle so each tier can be exercised without faking hardware.
// Stripped from production builds by the import.meta.env.DEV guard.
if (import.meta.env.DEV && typeof window !== "undefined") {
  const w = window as unknown as {
    __setTier?: (t: PerfTier) => void;
    __perfState?: () => PerfState;
  };
  w.__setTier = (t) => usePerfStore.getState().setTier(t);
  w.__perfState = () => usePerfStore.getState();
}
