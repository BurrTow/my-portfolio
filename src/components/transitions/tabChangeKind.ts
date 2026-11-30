import { useUIStore } from "@/store/useUIStore";

// mapOpen as it was just before the latest store update. Travel sets the tab
// while the map is open; on the instant path (low tier, reduced motion) the
// map closes in a second update straight after, so the current value alone
// would read that as a nav change.
let mapOpenBefore = useUIStore.getState().mapOpen;
useUIStore.subscribe((_, prev) => {
  mapOpenBefore = prev.mapOpen;
});

/**
 * Whether the tab change being handled came from the map (travel) rather than
 * the nav. Read-only on the store; call it while handling that change.
 */
export const isTravel = () => mapOpenBefore || useUIStore.getState().mapOpen;
