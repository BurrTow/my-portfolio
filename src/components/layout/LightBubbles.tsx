import type { CSSProperties } from "react";

/**
 * Light only: small bubbles rising slowly in the right margin, beside the
 * content column, which is over the blue panel there, so white and cyan
 * read and never sit behind text. Only from 2xl (1536px), where that margin
 * exists. Each rises on a slow CSS transform loop and fades before the
 * header buttons; negative delays spread them out from the first frame.
 * [left % of the margin, size px, rise s, delay s, look].
 */
const BUBBLES: [number, number, number, number, keyof typeof LOOK][] = [
  [20, 10, 18, -2, "cyan"],
  [55, 6, 22, -9, "fill"],
  [80, 14, 20, -15, "white"],
  [35, 8, 16, -6, "white"],
  [70, 5, 24, -19, "fill"],
  [12, 12, 21, -12, "cyan"],
];
const LOOK = {
  white: "border border-white/70",
  cyan: "border border-highlight",
  fill: "bg-white/25",
};

export function LightBubbles() {
  return (
    <div
      aria-hidden
      className="absolute inset-y-0 right-0 hidden 2xl:block"
      // The margin right of the content column (max-w-5xl, after the 14rem
      // nav rail), so no bubble ever passes behind the content.
      style={{ width: "calc((100vw - 78rem) / 2)" }}
    >
      {BUBBLES.map(([left, size, rise, delay, look], i) => (
        <span
          key={i}
          className={`light-bubble ${LOOK[look]}`}
          style={
            {
              left: `${left}%`,
              width: size,
              height: size,
              "--rise": `${rise}s`,
              "--delay": `${delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
