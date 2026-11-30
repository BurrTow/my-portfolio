import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { FOCUS_RING } from "@/components/ui/buttonStyles";

interface CardProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode;
  /** Whole-card hover lift. Off for large content cards that shouldn't move. */
  pop?: boolean;
}

/**
 * Shared hoverable/tappable surface for project, cert, and repo cards.
 *
 * The hover lift (`.card-pop`, index.css) scales the whole card so frame,
 * image, and text move as one. Large panels (`pop={false}`) get `.card-rest`
 * instead: a 2px lift and an accent border, no scale. Hover is gated to fine pointers and keyboard
 * focus-visible gets the same lift (no tilt); reduced motion gets none.
 * The press-down (scale 0.98) runs on the fast motion token.
 *
 * Two nested elements rather than one: `.notched` sets `position: relative`
 * itself, so putting it on the absolutely-positioned layer silently collapses
 * that layer to zero size and the card loses its frame entirely. The outer
 * span does the positioning, the inner one does the shape.
 */
export function Card({ children, className = "", pop = true, ...props }: CardProps) {
  return (
    <div
      // Dark draw/deal pop this in (darkCards.ts stageDarkPage).
      data-stagger="item"
      className={`group relative ${pop ? "card-pop" : "card-rest"} ${FOCUS_RING} ${className}`}
      {...props}
    >
      <span aria-hidden className="absolute inset-0">
        <span className={`${pop ? "card-slash" : ""} notched block h-full w-full origin-center transition-transform duration-[var(--motion-fast)] ease-[var(--motion-ease-exit)] [--fill:theme(colors.p3-black.panel)] ${pop ? "group-hover:[--edge:theme(colors.p3-red.DEFAULT)]" : "group-hover:[--edge:theme(colors.accent.DEFAULT)] group-has-[:focus-visible]:[--edge:theme(colors.accent.DEFAULT)]"} group-hover:[--fill:theme(colors.p3-black.raised)] group-active:scale-[0.98] group-active:ease-[var(--motion-ease)]`} />
      </span>
      <div className="relative p-5">{children}</div>
    </div>
  );
}
