/** One plain five-point star, reused at every placement. */
const STAR =
  "M12 1L14.7 8.8L23 9.2L16.5 14.3L18.8 22.3L12 17.6L5.2 22.3L7.5 14.3L1 9.2L9.3 8.8Z";

/** Kept to the margins. Phones show the two without `hidden`. */
const STARS = [
  {
    outlined: false,
    className: "hidden w-12 -rotate-12 text-p3-white md:block left-[14.5rem] top-[16%]",
  },
  {
    outlined: false,
    className: "hidden w-16 rotate-12 text-[rgb(var(--p5-black))] xl:block right-[6vw] bottom-[12%]",
  },
  {
    outlined: true,
    className: "w-6 rotate-6 text-p3-white right-3 top-[34%] xl:right-[31vw] xl:top-[11%] xl:w-9",
  },
  {
    outlined: true,
    className: "w-7 -rotate-6 text-p3-white left-2 bottom-24 md:left-[15rem] md:bottom-[7%] md:w-9",
  },
  {
    outlined: false,
    className: "hidden w-6 -rotate-12 text-p3-white xl:block right-[22vw] top-[58%]",
  },
];

/** A brush stroke with ragged ends and two stray streaks. */
const SLASH =
  "M0 124L64 100L30 99L158 74L112 70L306 52L702 22L912 10L868 30L1000 2L934 42L992 38L884 68L940 70L702 92L362 118L148 132L196 138L52 152L104 132L6 148L60 122ZM130 154L430 128L372 140ZM610 18L890 0L752 14Z";

/**
 * Dark mode's static decoration: halftone, starburst, brush slash and stars.
 * Rendered inside BackgroundFX, which is already aria-hidden, behind all
 * content and untouchable by the pointer. Nothing here moves.
 */
export function DarkBackdrop() {
  return (
    <>
      <div className="p5-halftone hidden xl:block" />
      {/* xl: top right, over the red slab. Below that the top right belongs to
          the header buttons, so it shrinks into the bottom-right corner. */}
      <div className="p5-burst absolute bottom-16 right-0 w-40 -scale-y-100 bg-p3-red md:bottom-0 md:w-64 xl:bottom-auto xl:top-[4.5rem] xl:w-[30vw] xl:scale-y-100 xl:bg-transparent" />
      <svg
        viewBox="0 0 1000 160"
        className="absolute bottom-[14%] left-[16%] w-[70%] -rotate-[14deg] overflow-visible md:left-64 md:w-[62%]"
      >
        {/* The white copy underneath keeps an edge where red crosses red. */}
        <path d={SLASH} transform="translate(10 9)" className="fill-current text-p3-white" />
        <path d={SLASH} className="fill-current text-p3-red" />
      </svg>
      {STARS.map(({ outlined, className }) => (
        <svg
          key={className}
          viewBox="0 0 24 24"
          fill={outlined ? "none" : "currentColor"}
          stroke={outlined ? "currentColor" : "none"}
          strokeWidth="1.5"
          className={`absolute ${className}`}
        >
          <path d={STAR} />
        </svg>
      ))}
    </>
  );
}
