import type { ReactNode } from "react";

/**
 * Inert stand-in for a link that doesn't exist yet. Keeps the action button's
 * shape so the row doesn't collapse, but drops to the muted edge colour and
 * carries no hover, cursor, or focus affordance.
 */
export function PendingLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`action action-muted relative select-none font-ui text-sm font-semibold uppercase tracking-wide ${className}`}
    >
      {children}
    </span>
  );
}
