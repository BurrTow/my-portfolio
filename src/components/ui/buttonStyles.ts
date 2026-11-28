export type ButtonVariant = "primary" | "ghost";

// Shared focus treatment: every interactive surface uses this same ring so
// keyboard focus is consistent across nav, cards, buttons, and links.
export const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Label typography for slanted tabs: the nav rail and the map destination
 * list share it so the two read as the same control. */
export const TAB_LABEL =
  "-skew-x-6 font-ui text-lg font-semibold uppercase tracking-wide";

/** The action-button primitive (docs/shapes.md). Shape, size, padding, colours
 * and focus ring come from .action in index.css; only type is set here. */
export function buttonClassNames(variant: ButtonVariant = "primary") {
  const role = variant === "primary" ? "action-primary" : "action-secondary";
  return `action ${role} relative font-ui text-sm font-semibold uppercase tracking-wide disabled:pointer-events-none disabled:opacity-40`;
}
