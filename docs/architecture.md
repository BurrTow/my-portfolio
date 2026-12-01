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
| Tab wipe bars | 40 | `MaskWipe` | only during a tab change |
| Map screen | 30 | `MapScreen` | while `mapOpen` |
| Nav | 20 | `Nav` | always |
| Tab content | 0 | `Shell` → `SliceTransition` | always |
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
- **`MaskWipe`** — skewed panels sweeping across, triggered by `navSeq`. It
  owns the trigger and container and reads the theme once per wipe; the
  visuals are [`LightWipe`](../src/components/transitions/LightWipe.tsx) (six
  bars, the frozen reference) in light, and nothing in dark, which has its
  own transitions (the card moves above, the spin below). Dark timing lives in
  [`theme/darkMotion.ts`](../src/theme/darkMotion.ts). Reduced motion renders nothing.
  Transform only, never clip-path: it spans the viewport, and clip-path is
  paint.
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
  instead of the bar sweep (MaskWipe skips `LightWipe` for it). Low tier
  crossfades in ~150ms; reduced motion cuts.
- **Tab changes: the bar sweep, plus** a 2px cyan glint on each blue bar's
  leading edge (`LightWipe`; none on the red bar, none on the low tier).
  As the bars clear, the new page follows them out (`lightMotion.ts`): the
  heading's letters rise from just below and settle, the underline draws in
  from left to right, then each card or panel drifts up 30ms apart, all on
  the smooth light ease, readable by ~350ms. Dark keeps its own reveal
  objects; SectionHeading and the tabs pick by theme
  (`useTabStaggerContainer`).
- **Card hover sheen:** in light, as a card lifts on hover, a soft white
  diagonal band glides across it once (450ms), clipped to the card's shape:
  the inner `.notched` span's `::after`, moved by `translateX`. Plays on
  hover-in only; focus lifts without it; reduced motion has none.
- **Ambient background** (`BackgroundFX`, `LightBubbles`): white diagonal
  stripes drift very slowly on the blue panel only (a 20s CSS transform loop
  on an oversized layer, clipped by the panel), and six small white and
  cyan bubbles rise in the right margin beside the content column (2xl and
  up, never behind text), fading before the header buttons. High tier gets
  both, medium the stripes only; the low tier, reduced motion and touch are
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
