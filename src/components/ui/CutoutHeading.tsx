import type { CSSProperties } from "react";
import { TABS, TAB_LABELS } from "@/store/useUIStore";

// Fixed by position, so a letter never changes between renders.
const TILTS = [-5, 3, -2, 6, -4, 2, -6, 4];
const SHIFTS = [0, 2, -2, 1, -1, 3];
const SCALES = [1.15, 0.9, 1, 0.85, 1.05, 0.95];

/**
 * Dark mode's section heading: ransom-note letter boxes over a large outlined
 * section number. Screen readers get the plain title; the boxes are hidden.
 */
export function CutoutHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const section = TABS.findIndex((id) => TAB_LABELS[id] === title) + 1;

  return (
    <div className="relative isolate mb-6">
      <span aria-hidden className="cutout-numeral font-display font-bold">
        {String(section).padStart(2, "0")}
      </span>
      <h2 className="cutout-title font-display font-bold">
        <span className="sr-only">{title}</span>
        <span aria-hidden className="flex items-end">
          {[...title].map((ch, i) => (
            <span
              key={i}
              className="cutout-letter"
              style={
                {
                  "--tilt": `${TILTS[i % TILTS.length]}deg`,
                  "--shift": `${SHIFTS[i % SHIFTS.length]}px`,
                  "--scale": SCALES[i % SCALES.length],
                } as CSSProperties
              }
            >
              {ch}
            </span>
          ))}
        </span>
      </h2>
      {subtitle && (
        <p className="cutout-sub mt-4 max-w-prose font-ui text-base">
          {subtitle}
        </p>
      )}
    </div>
  );
}
