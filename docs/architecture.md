# Architecture

A single-page React app with no router. One screen, five content panels, and a
stack of overlays above them. Navigation is state, not URLs — see
[ADR 0005](adr/0005-typed-data-files.md) for why.

## The overlay stack

Everything mounts at once and layers by z-index. Nothing is "a route"; the
intro is an opaque sheet sitting on top of a nav and tab panel that are already
live underneath it.

| Layer | z | Component | Mounted |
| --- | --- | --- | --- |
| Intro exit panels | 60 | `IntroExit` | only while the intro is leaving |
| Title screen | 50 | `IntroSequence` | until dismissed or skipped |
| Lightbox | 50 | `ImageLightbox` | while open (portalled to `body`) |
| Tab overlay | 40 | `MaskWipe` | mounted per tab change; draws nothing (kept until removed from `App.tsx`) |
| Map screen | 30 | `MapScreen` | while `mapOpen` |
| Nav | 20 | `Nav` | always |
| Light tab move (copy, glint, splash edge) | 5–6 | `lightFlip.ts` | only during a light nav change |
| Tab content | 0 | `Shell` → `SliceTransition` | always |
| Light tarot card | −1 | `TarotFrame` | light only, always |
| Light tab sweep bars | −5 | `lightFlip.ts` (`playSweep`) | only during a light flip or splash |
| Drifting stripes | −10 | `BackgroundFX` | always |

### Boot sequence

1. `main.tsx` renders `App`. No conditionals, no routing.
2. `IntroSequence` decides whether to show the title screen:
   `introDone || reducedMotion || localStorage["portfolio:intro-seen"]` skips it.
3. The title screen **never advances on a timer**. Leaving is always explicit —
   click, Enter, or Skip.
4. On dismissal `IntroExit` sweeps three heavy panels across the frame. When
   they fully cover it, it fires `onCover`.
5. `onCover` — not `onComplete` — is where the destination is chosen. Doing it
   on completion meant the panels cleared over the *old* view, which is the
   "flash of main content" bug. See
   [ADR 0002](adr/0002-wipe-over-shards.md).
6. `App.handleIntroFinish` picks the landing screen: `window.innerWidth >= 768
   && tier !== "low"` opens the map; anything smaller goes straight to the tabs.

### Why the lightbox is portalled

`SliceTransition` puts a `clip-path` on the tab wrapper. A clipped ancestor
becomes the containing block for `position: fixed` descendants — rendered in
place, a full-screen overlay sits inside the panel instead of over the viewport.
`ImageLightbox` renders into `document.body` to escape that.

The same clip is why its resting shape is inflated 2% past every edge: children
that paint slightly outside their box (the card hover) were being sliced off.

## Two motion systems, on purpose

| | [`theme/motion.ts`](../src/theme/motion.ts) | [`theme/introMotion.ts`](../src/theme/introMotion.ts) |
| --- | --- | --- |
| Used by | tabs, cards, nav, map, headings | the intro exit only |
| Runs | constantly | once per session |
| Tuned for | quick and unobtrusive | weight and drama |

They are separate because sharing them meant every tweak to the opening moment
also retuned ordinary navigation. `motion.ts` additionally exports the raw
easing curves (`EASE_SNAP`, `EASE_BLADE`) so keyframe animations can match.

**One exception sits outside both.** The demo carousel in
[`DemoPanel`](../src/features/projects/DemoPanel.tsx) uses GSAP, loaded with a
dynamic import when the carousel first mounts, for direction-aware slides and
a drag that follows the finger. It is the only GSAP in the codebase and it is
not in the entry chunk — see [ADR 0007](adr/0007-gsap-in-the-demo-carousel.md).

### Theme separation

Light mode is the reference and is frozen unless a change to it is
explicitly asked for. Dark-mode work lives in dark-only components, dark-only
constants, or CSS scoped to dark (`:root:not([data-theme="light"])`, which
also covers the no-attribute default, or `[data-theme="dark"]`); a shared code
path is never changed in a way that alters light. When a component needs
different visuals per theme, it is split into Light/Dark variants behind a
thin switch that keeps shared behaviour (triggers, timing hooks,
accessibility) in one place, as `MaskWipe` does. No wipe or transition uses a
full-panel white or near-white, or makes a large sudden jump in brightness.

### Motion tokens

Each theme has its own feel; what animates and when stays the same. Light
(Persona 3) uses a soft ease-out with no overshoot, 0.2 / 0.3 / 0.45s. Dark
(Persona 5) uses a quick start with a slight overshoot, 0.15 / 0.22 / 0.35s,
and swings cards to -1.5° and back to level as they lift on hover.

The values live in two places, **which must change together**:

- [`theme/motionTokens.ts`](../src/theme/motionTokens.ts): `useMotionTokens()`
  returns `{ ease, spring, duration }` for Framer Motion, from the theme store.
  Reduced motion gets zero durations.
- [`index.css`](../src/index.css): `--motion-ease`, `--motion-ease-exit`, `--motion-fast`,
  `--motion-base`, `--motion-slow` per theme, read by the CSS hovers (cards,
  nav tabs, buttons). Card lift sizes (`--card-lift`, `--card-scale`)
  and the dark `card-tilt` keyframes exist only here.

`ease` is for entering a state (hover-in, focus-in) and may overshoot;
`easeExit` / `--motion-ease-exit` is for returning to rest and never does, so
nothing tips past its rest value (a scaleX fill below 0 mirrors to the wrong
side). CSS puts the enter curve on the `:hover` / `:focus-visible` rule and the
exit curve on the base rule, because a transition uses the curve of the state
it is moving to.

In dev, a check compares the two on load and on every theme change and logs a
`console.warn` on a mismatch. It is stripped from production builds.

Each transition is deliberately distinct:

- **`SliceTransition`** — diagonal clip-path reveal, for tab-to-tab content
  swaps. Dark, per tab change: travel from the map uses `darkSliceVariants`
  (a 100ms fade-out, then a pop in at the spin's swap). A nav change is a
  CARD move on the dark DECK: the page is the front card (`.dark-card`, an
  opaque fill and a dark red `--deck-edge` reaching 16px past the content,
  8px on phones, without moving the layout), and two resting cards sit
  behind it, 10px and 20px down-right and tilted back around their top-right
  corner, peeking out at its edges (`DECK_POSES`; hidden below 768px). The
  tilt is capped by page height (`restingPose`) so a card's bottom never
  swings out more than 12px / 24px: the peek looks the same on every page.
  None of it can add scroll to the page: `Shell`'s outermost wrapper is
  `overflow: clip` (the full viewport width, so only what is off-screen is
  cut, and no scroll container), and the root has `scrollbar-gutter: stable`
  so a scrollbar coming or going never shifts the layout. In dev, each dark
  tab change logs the page's scroll size and warns if the transition pushed
  it past both the before and the after size.
  The resting cards (`RestingDeck`) also lean slightly toward the mouse,
  the back one more than the front, and the top one peeks out the way a
  pull goes while a nav item is hovered or focused; both settle on the dark
  spring, never idle or loop, and only on a desktop mouse at the high tier.
  They hold still while the map is open and while a pull runs. The listeners
  are passive and read-only, so card hovers, the demo carousel and the
  lightbox are untouched.

  Every dark tab change is one move, the PULL: the old page tucks back out
  of the way (0.94, onto the top resting pose, done by 150ms) and fades into
  the resting card under it, so the deck is page + 2 resting cards again.
  The new page, carrying its content, slides out from behind the deck to the
  side (drifting down moving down the nav, up moving up), lifts toward the
  viewer (1.04, 7px up) and moves in front of the deck mid-lift, travels over
  the deck to the front fully in view, and seats with no overshoot and a
  tiny press, ending at `transform: none` so its text is crisp. Below 768px or on touch it is
  the SLIDE: the old page slides out one side and the new one in from the
  other, with no deck.

  [`darkCards.ts`](../src/components/transitions/darkCards.ts) moves the old
  page: an inert copy taken the moment the tab is set, before React
  re-renders, with media as dark placeholders. `SliceTransition` brings the
  new page in (`darkPullVariants`, `darkSlideVariants`), and its ref
  (`stageDarkPage`) pops the `data-stagger="heading"` element and each
  `data-stagger="item"` (on `Card`, `Panel`) in once it has seated, 70ms
  after the title starts (15ms apart; 22ms on the mobile slide). The title
  (`data-stagger="heading"`, on `SectionHeading`) stays at opacity 0 while the
  card moves (still read by screen readers), skips its usual reveal on mount,
  and plays it once the card has seated, a little quicker in dark (0.31s a
  letter); a new tab change, travel or a theme toggle finishes it at once
  while it settles; the tabs skip their own entrance stagger meanwhile
  ([`tabStagger.ts`](../src/components/transitions/tabStagger.ts)), and holds iframes and videos behind a dark page-outline
  placeholder until it lands, then fades them in. In dark the nav rail's
  active fill is one shared element (`layoutId`) that slides to the new tab.
  The low tier fades the old page's copy out over an instant swap and keeps
  the deck static; reduced motion swaps instantly.
  Travel is told apart from a nav
  change by [`isTravel`](../src/components/transitions/tabChangeKind.ts):
  the map was open when the tab changed.
- **`MaskWipe`** — the tab-change overlay's trigger (`navSeq`) and
  container, over everything. It draws nothing: the old light bar sweep over
  the page (`LightWipe`) has been removed, since every light nav change has
  its own move, with a new sweep *behind* the card (below), and dark has
  its own transitions (the card moves above, the spin below). It stays until
  it is taken out of `App.tsx`. Dark timing lives in
  [`theme/darkMotion.ts`](../src/theme/darkMotion.ts). Reduced motion renders nothing.
- **`mapScreenVariants`** — scale + fade. The map is a dialog opening *on top of*
  the page, not a content swap in the same slot, so it reads differently from
  tab navigation. Dark replaces it with the SPIN
  ([`darkSpin.ts`](../src/components/transitions/darkSpin.ts)), clockwise to
  open and counter-clockwise to close (Close, Esc) and to travel. An original
  inline-SVG starburst (uneven crossed blades around an open centre, an
  off-white frame with a thin near-black edge, a static off-white-to-near-black
  blade gradient, one red accent) winds back 10°, whips round as it grows,
  squashes slightly at top speed, holds 25ms at its peak, and leaves, with a
  half-size inner burst counter-rotating inside it 35ms behind, like gears.
  On a desktop at the high tier more layers add depth: an outline echo 50ms
  behind, two faint afterimages trailing it while it is fastest, a thin red
  shockwave ring (invisible until the hit, then bursting out from the burst's
  own size), a narrow red band cutting across behind the bursts, five framed
  shards and four curved swooshes trailing the blades along the spin, and
  five star sparks popping out on the exit (21 elements, one layer). Every
  layer is transparent by ~355ms, so nothing lingers over the incoming text;
  the layer is removed at ~490ms.
  The medium tier, phones and touch draw the two bursts alone. The scene swaps
  during the hold, at 200ms: the map UI assembles after it (header, the
  destinations ~27ms apart, the map, the controls bar, readable by ~350ms)
  or staggers out before it. The spin plays only when the visitor opens the
  map; page load (intro hand-off, returning visitor) opens it instantly. The
  background never moves or changes. Low tier crossfades the overlay in
  ~150ms; reduced motion cuts.

### Light-mode motion

Light (Persona 3 mood: smooth, flowing, watery) has its own transitions in
light-only code, mirroring the dark ones' structure: the same moments, the
same tier gating, the same rule that page load never animates.

- **Map: the RIPPLE**
  ([`lightRipple.ts`](../src/components/transitions/lightRipple.ts), timing
  in [`theme/lightMotion.ts`](../src/theme/lightMotion.ts)). One slow, soft
  wave spreads from the screen centre like a drop into water, on open, close
  and travel alike: an original irregular outline (a smooth curve whose
  radius swells and dips unevenly) drawn as a wide pale-blue band, a thin
  cyan glint and a crisp blue crest, scaled from the centre past the screen
  edges over 700ms, fast at first and settling, turning ~10° and stretching
  slightly unevenly so its outline flows like water. The map surfaces as it
  spreads (a smooth rise, no overshoot, readable by ~350ms) and sinks away on
  close. Mostly transparent, never a solid or dark fill. Travel has the wave
  (no tab sweep for travel). Low tier
  crossfades in ~150ms; reduced motion cuts.
- **The tarot card** ([`TarotFrame`](../src/components/layout/TarotFrame.tsx)):
  the tab content sits on one opaque pale card (`#f7fbff`) with a double
  rule (2px `#1269cc`, a 5px gap, 1px `#6d9ac7`), original ornamental
  corner pieces (the outer rule stepping in, the inner one curling round a
  small diamond), the section's Roman numeral (`TAROT_NUMERALS`, I Projects
  to V About) in a pointed-end cartouche breaking the top rule at its
  centre, and a small diamond-and-rules ornament breaking the bottom one;
  all aria-hidden. It is a sibling of the content in the tab panel, reaching
  `--card-bleed` past it at z −1 like the dark page card, so the layout
  never moves and content cards paint over it; every ornament stays in the
  bleed or outside the card, never under text. Below 768px: the double rule
  (3px gap) and the cartouche, static.
  On a desktop mouse at the high tier the frame alone comes alive; the
  content never moves or tilts. A soft band (white core through cyan, a
  static gradient moved by transform) slides along the outer rule with the
  cursor, inside four 2px strips that clip it to the line, lit by how near
  the cursor is; each ornament's thin cyan foil copy lights the same way.
  The rules shift up to 1.5px toward the cursor and the ornaments up to 3px
  (the corner motifs stop 3px short of the rules, an inlay, so the
  difference never shows as a kink). The numeral drifts 1.5px up and down
  over ~6.4s, the only idle motion. One passive mouse-only pointermove
  listener writes MotionValues smoothed by the light spring; no React state
  per move; the box is measured on resize only; pointerleave and window blur
  ease it back to rest. Held still while the map is open, while a tab change
  moves the card (`watchLightMove` in `lightFlip.ts`) and while the tab is
  hidden. Static on touch, below 768px, on the mid and low tiers and with
  reduced motion.
- **Tab changes** ([`lightFlip.ts`](../src/components/transitions/lightFlip.ts),
  timing in `lightMotion.ts`). As in dark, the old page is an inert copy
  taken the moment the tab is set (media as light placeholders, ids
  stripped), and the new page is there at once (`lightFlipVariants`,
  `lightSplashVariants`, `lightCutVariants`).
  - **FLIP** (desktop, high tier), calmer and longer than dark's moves, so
    the turn itself is seen: the card lifts (6px up, 1.03, 0–110ms), turns
    over, rotateY 180° on an even ease-in-out (`cubic-bezier(0.45, 0, 0.55,
    1)`, under 25% of the turn in its first quarter, edge-on at ~380ms,
    110–650ms), one way moving down the nav and the other moving up, then
    settles flat and level (650–760ms, no wobble). Front face: the copy,
    in a fixed layer clipped to the viewport; back face: the real tab panel,
    turned away at once so the new page mounts unseen. Both turn around the
    same screen point under a 1400px perspective (on the layer and on the
    panel's parent), with `backface-visibility: hidden`, so the numeral
    changes edge-on. A narrow band (a cyan core between soft blue edges, so
    cyan only sits on blue) crosses the incoming face from edge-on, over
    180ms (380–560ms), clipped to the card. On landing (760ms) the panel's
    transform is cleared to none and the copy removed in the same callback.
  - **SPLASH** (phones, touch, the mid tier): one irregular, wavy-edged
    shape, like water spreading (`SPLASH_POINTS`: 22 points round a circle
    whose radius swells and dips unevenly, the same points throughout),
    grows from the new tab's nav item (the card's centre if none is on
    screen) on the dark PULL's timing: over 480ms, growing only until it
    covers the visible card (`coverScale`: the outline's own reach toward
    every point of the card's edge, so none of the time is spent growing
    off-screen), with the even ease-in-out (`cubic-bezier(0.45, 0, 0.55, 1)`)
    on the share of the card covered rather than its size: ~12% covered in
    the first quarter, ~90% by ~380ms. It turns 15° as it grows: the real
    panel is clipped to it as a `polygon()`, the copy on top has the same
    shape cut out (an even-odd `path()`), so the old page stays until
    covered, even where the new page is shorter. A thin edge line (blue
    band, cyan core: an SVG path of the same points, non-scaling stroke,
    moved by its transform) follows the outline and fades over the last
    40%. No round rings, nothing like the map's ripple. The numeral changes
    as the splash passes.
  - **SWEEP**, layered with both (`playSweep`, timing `LIGHT_SWEEP`): soft
    blue bars cross the viewport *behind* the tarot card, in a fixed,
    clipped layer at z −5 (over the background, under the card and its
    copy), so they show in the card's margins and across the whole screen
    while the flip is edge-on. They start the moment the tab is set, ahead
    of the flip's turn (110ms) and the splash's visible spread, from the
    side the nav moved from; each has its own width and speed, 50ms apart,
    on the even ease, a static gradient from `#1269cc` to a lighter blue
    (never animated) with a 2px cyan glint on its leading edge, skewed the
    way it travels. High tier (flip): 4 bars, clear by 730ms (the flip lands
    at 760). Mid tier and phones (splash): 2 bars, clear by 410ms (the splash
    covers at 480). At most 44% / 21% of the width even if every bar were on
    screen at once; mid-to-light blue only. The card stays readable on its
    own timing (~650ms flip, ~380ms splash). Low tier and reduced motion
    have none. (It replaces `LightWipe`, the old sweep over everything,
    now removed.)
  - Then (`stageLightPage`) the heading's letters rise and settle and the
    underline draws, and each card or panel drifts up 30ms apart: once the
    flip's new face is front (650ms; the title is up by ~1.1s, the last card
    by ~1.2s), or 100ms into the splash with fewer staggered slots (readable by ~380ms). Iframes
    and videos wait behind a light placeholder until the card lands or the
    splash has covered.
    The tabs skip their own entrance meanwhile (`TabStaggerSilenced`).
  - Low tier: the copy fades out over the new page in 150ms; reduced motion
    cuts. A new tab change or a theme toggle mid-move finishes it at once
    (no transform, clip or hidden title left behind); no timers, no React
    state per frame. Neither move can add scroll: the copy's layers are fixed
    and viewport-clipped, and `Shell`'s `overflow: clip` cuts the panel.
  The move depends on the tier, so a desktop that guesses wrong gets the
  phone move: Brave's random core count did that, and is now ignored, and
  frames during a transition never count toward a downgrade
  ([performance](performance.md#tier-detection)).
  Page load and travel keep `sliceVariants`. Dark keeps its own reveal
  objects; SectionHeading and the tabs pick by theme
  (`useTabStaggerContainer`).
- **Card hover** (project, certificate, repo cards and the About panels,
  which use the same hover at their smaller scale): the card keeps its
  light lift, and a `#1269cc` bar grows along its whole bottom edge, the
  mirror of dark's red bar with the same mechanics (the inner `.notched`
  span's `::after`, scaleX from the left, a calm overshoot on hover-in that
  the card's own shape clips, a non-overshooting exit). And, once per
  hover-in, a soft ripple spreads inside the card from where the mouse came
  in ([`LightCardRipple`](../src/components/ui/LightCardRipple.tsx), one
  delegated listener, so `Card` stays shared): a very faint pale-blue disc
  and a thin ring (cyan core on a soft blue band, non-scaling stroke) grow to
  the card's farthest corner over 500ms on the light ease and fade, drawn in
  the `.notched` span so the card's shape clips it, under the content and
  the bar. Never on hover-out, never looping. Hover needs a fine pointer;
  keyboard focus gets the lift and the bar, and the ripple from the card's
  centre. Reduced motion: the bar appears as a plain colour change, no lift
  or ripple; the low tier has no ripple. The earlier hover sheen is gone
  (the tarot frame's shimmer took its place).
- **Ambient background** (`BackgroundFX`, `LightBubbles`): white diagonal
  stripes drift very slowly on the blue panel only (a 20s CSS transform loop
  on an oversized layer, clipped by the panel), and twelve small white and
  cyan bubbles rise in the right margin beside the content column (2xl and
  up, never behind text), fading before the header buttons. With the mouse
  over the blue panel (inside its slanted edge, xl and up), the stripes shift
  up to 8px against the cursor and the bubbles up to 16px with it, so they
  read as two depths, on the light spring; both ease back when it leaves
  (`useLightPanelParallax`: one passive mouse-only listener, the panel
  measured on resize only, no React state per move; high tier only). High
  tier gets all of it, medium the stripes' drift only; the low tier, reduced motion and touch are
  static. Paused while the map is open or the tab is hidden; remounted fresh
  on a theme change. Dark renders none of it.

**Brightness limit for dark transitions.** No frame may show a solid
full-screen colour, a full panel of white or near-white, or a shape covering
more than ~40% of the viewport, and the largest-coverage moment lasts under
~80ms. The starburst was sized against this by rasterising it at every frame
on a desktop and a phone viewport, every layer together: the silhouette never
covers more than ~31% (desktop) / ~37% (phone), and times opacity it peaks at
~25% / ~30% around the swap, within 90% of that for 40-50ms.

## Map interaction

The map is mouse-first, and what it offers depends on the input device and the
performance tier. Nothing here is keyboard-facing: the arrow/Enter/Escape flow
is unchanged by any of it.

### Input modality

Read from `(pointer: fine)`, not from screen size.

| | fine pointer (mouse) | coarse pointer (touch) |
| --- | --- | --- |
| Pin hover | scale 1.12, blue glow, label lifts | none — there is no hover to preview with |
| Pin activation | **one click travels** | tap to select, tap again to confirm |
| Parallax | yes, on high tier | never |

Two details make the touch path work, and both are easy to regress:

- Pins hover-select on **`pointerenter` with `pointerType === "mouse"`**, not
  `mouseenter`. A touch tap fires the compatibility mouse events too, so
  `mouseenter` would pre-select the pin and turn the first tap into a confirm.
- Pins focus-select only when the button matches **`:focus-visible`**. A tap
  focuses the button as well, with the same consequence. Keyboard focus still
  selects, which is what Tabbing to a pin relies on.

### Depth planes

[`CityscapeBackdrop`](../src/features/map/CityscapeBackdrop.tsx) is five
stacked planes of inline SVG, back to front:

| Plane | Contents | Shift |
| --- | --- | --- |
| sky | sky gradient and the diagonal light shafts | **+6px** |
| far | small hazy skyline, lightest and bluest | −4px |
| mid | mid buildings, first lit windows | −9px |
| near | largest darkest buildings, with side faces — **pins live here** | −14px |
| fore | left/right/street silhouettes framing the frame | −16px |

`shift` is how far a plane travels against the pointer. The sky takes a
**positive** value so the shafts move *with* the cursor while the buildings
move against it, which widens the apparent gap between them.

Depth is painted, not filtered. Atmospheric perspective carries it — far
planes lighter, bluer and lower contrast, near planes darker with sharper
windows — plus an angled side face on the nearest buildings so they read as
volumes, a static street-level fog gradient and a vignette. **No blur, no
backdrop-filter, no animated filters anywhere.**

Every plane is drawn at `OVERSIZE = 1.09` and the frame clips, so neither the
shift nor the tilt can expose an edge. Pins render as children of the near
plane, so their hit areas ride the same transform as the buildings — verified
by hit-testing at maximum tilt.

**There is no CSS 3D.** An earlier build of this used `perspective: 1200px`,
`preserve-3d` and per-plane `translateZ` with scale compensation. It measured
**30fps with 59% of frames over budget, even unthrottled**, and tripped the
frame monitor into downgrading itself. The same five planes under a flat 2D
transform hold 60fps: a continuously changing 3D transform re-rasterises the
vector artwork every frame instead of compositing it, and `will-change` did not
help. The tilt is now a 2D `rotate` of at most 2°.

### Travelling to a destination

Confirming is distinct from dismissing, and uses a different exit:

- **Dismiss** (Escape, Close) — the existing scale-and-fade, unchanged.
- **Confirm** (pin click, Enter, Travel) — the backdrop zooms to 1.6 with its
  `transform-origin` on the chosen pin while the panel fades, ~280ms.

The destination tab is set **at the start** of that zoom, while the opaque map
still covers the screen, so the old page is never visible during the hand-off.
`MaskWipe` is already listening on `navSeq` and plays over the top; no second
wipe system exists. Pointer events are disabled on the dialog for the duration,
so a double click cannot fire two navigations.

## State

### [`useUIStore`](../src/store/useUIStore.ts) — navigation

| Field | Purpose |
| --- | --- |
| `activeTab` | Which of the five tabs is showing. Defaults to `projects`. |
| `navSeq` | Increments on **every** navigation request, including re-selecting the current tab. `MaskWipe` watches this rather than `activeTab`, so confirming your current destination still plays a transition instead of looking broken. |
| `mapOpen` | Whether the map overlay is up. Also what `BackgroundFX` watches to freeze its drift. |
| `introDone` | Set once the intro finishes; also persisted to `localStorage`. |

`mapOpen` is load-bearing beyond the map itself. `MapScreen` runs its own exit
animation and only calls `onClose` when it finishes, which keeps `mapOpen` true
for the whole exit — and therefore keeps the backdrop frozen while a
semi-transparent screen is on top of it. Flipping it earlier reintroduces the
regression described in [performance](performance.md).

### [`usePerfStore`](../src/store/usePerfStore.ts) — capability flags

Holds `tier` plus the `backgroundFx` flag. Effects come off a ladder rather
than all at once, and the map always renders. Covered in
[performance](performance.md).

## Data layer

No CMS, no fetching, no async. Content is typed arrays compiled into the bundle.

| File | Feeds |
| --- | --- |
| [`data/site.ts`](../src/data/site.ts) | Name, tagline, bio, contact — read by the title screen, About tab and map status card |
| [`data/projects.ts`](../src/data/projects.ts) | Projects tab, detail view, demo panel |
| [`data/certificates.ts`](../src/data/certificates.ts) | Certificates tab and lightbox |
| [`data/links.ts`](../src/data/links.ts) | Repos tab and the map's repo count, derived from each project's `repo` |
| [`data/resume.ts`](../src/data/resume.ts) | Resume tab |

Types live in [`types/content.ts`](../src/types/content.ts). Optional fields are
the mechanism for empty states: no `repo` renders "Repo coming soon", no
`image` makes a certificate card inert, no `demo` renders no demo section. Those
are real expected states, not edge cases.

`MapDetail` derives its counts from the data arrays (`projects.length`) rather
than hardcoding numbers, so they cannot drift from what the tabs show.
