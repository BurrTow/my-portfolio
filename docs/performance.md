# Performance

The site measures the device rather than assuming, and degrades decoration
before it degrades anything functional.

## Tier detection

[`useDeviceTier`](../src/hooks/useDeviceTier.ts) makes a cheap static guess
before anything heavy renders:

| Tier | Condition |
| --- | --- |
| `high` | 8+ cores **and** (8 GB+ RAM or RAM unreported) on a non-mobile viewport |
| `mid` | 4+ cores, or a capable phone |
| `low` | Fewer cores, ≤2 GB RAM, or a small screen with few cores |

These signals are coarse and partly unavailable — `deviceMemory` is Chromium
only, `hardwareConcurrency` can be clamped for privacy, and neither says
anything about the GPU or thermal state. So this is a starting bucket, not a
verdict. With no usable core count a desktop starts at `high` and the frame
monitor corrects it; a phone starts at `mid`. Brave's count is treated as
missing: its fingerprinting protection reports a random value from 2 up to
the real one, fixed for the session, so a 12-core desktop landed on `high`,
`mid` or `low` at random (and with `mid`, on the phone transitions).

## The frame monitor

[`useFrameMonitor`](../src/hooks/useFrameMonitor.ts) then measures reality and
corrects the guess.

| Constant | Value | Why |
| --- | --- | --- |
| `WARMUP_MS` | 1500 | The moment the intro ends is the busiest of the session — the wipe plays and the map mounts. Sampling immediately measures that burst, not the device. |
| `SAMPLE_MS` | 3000 | Long enough to be representative, short enough to stop costing anything. |
| `SLOW_FRAME_MS` | 25 | ~40fps. Above this per frame, the device is not keeping up. |
| `SLOW_RATIO` | 0.35 | Fraction of slow frames in a window that counts as "consistently" slow. |
| `WINDOW` | 45 | Rolling sample size. |
| `QUIET_MS` | 900 | Frames this soon after a tab change, the map opening or closing, a theme switch or a return to the tab are not sampled: transitions are the busiest moments, not the steady state. |
| `SMOOTH_RATIO` | 0.05 | A window with at most this fraction of slow frames counts as recovered. |
| `MAX_UPGRADES` | 2 | One full recovery's worth of steps per session, so the tier cannot see-saw. |

It judges by the **proportion** of slow frames rather than a mean: one stall
while fonts land should not condemn a device, but a third of frames missing
budget is a real problem. It records timestamps only — reading layout per frame
would force reflow and starve the loop doing the measuring, making a healthy
page look slow.

Monitoring is held until the intro finishes, for the warmup reason above.
After a downgrade it keeps watching idle frames, and when they recover it
steps back up (`upgrade`), in reverse order and never past the static guess
(`ceiling`), at most once per session; a second slowdown stays down.

## The degradation ladder

[`usePerfStore`](../src/store/usePerfStore.ts) drops one capability at a time:

1. `backgroundFx` — the drifting stripe backdrop
2. the tier falls to `low`, which stills the map (no parallax, hover or zoom)

**The map, its illustration and its pins are never gated.** They are
navigation. The tier only takes motion away. Its inputs are unreliable too:
Brave's fingerprinting protection alters the core count, and an earlier rule
that dropped the illustration on `low` hid the map from Brave users on iPhone.
Missing or invalid core values count as `high` on a desktop, `mid` on a
phone; Brave's core count always counts as missing.

Dev-only handles exist for exercising each tier without faking hardware:

```js
__setTier('low')    // force a tier
__perfState()       // read current flags
__replayIntro()     // clear the seen flag so the intro plays again
```

## The known regression class

> **A translucent or semi-transparent full-viewport layer animating on top of
> other animating content.**

This has cost frame rate on this project more than once:

- An early shatter intro used seven full-viewport `clip-path` layers and halved
  frame rate at 4× throttle. Rebuilt as narrow skewed bands — the same shape at
  roughly a seventh of the area — it holds. See
  [ADR 0002](adr/0002-wipe-over-shards.md).
- A translucent overlay over the drifting backdrop halved frame rate in an
  earlier map build. Overlays are opaque now for exactly this reason.

The rules that follow from it:

- **Full-viewport overlays are opaque.** `MapScreen` and `ImageLightbox` both
  use solid `bg-p3-black`.
- **If a full-screen layer must be translucent, freeze what is underneath.**
  The map's scale+fade is the one place this is allowed, and only because
  `mapOpen` stays true for the whole animation, so `BackgroundFX` is frozen
  throughout. Change that ordering and it becomes the bug again. Dark's
  map spin follows the same rule: the overlay's fade runs at the swap while
  `mapOpen` is still true, and the spin is at most 21 composited elements
  (the burst is 60vmax, scaled 0.33 to 1.8) that together never cover more
  than ~37% of the screen. Medium tier, phones and touch draw two bursts.
- **Prefer transform and opacity over clip-path and layout** for anything
  screen-sized. Transform composites; clip-path paints.
- **Animate backdrop-filter's opacity, never its radius.** Re-blurring at a new
  kernel size every frame is the expensive half.

## Map interaction by tier

The map's pointer effects come off the same ladder as everything else.

| | high | medium | low | reduced motion |
| --- | --- | --- | --- | --- |
| Depth planes painted | yes | yes | yes | yes |
| Per-plane parallax shift | yes | yes | no | no |
| Whole-stack tilt (2° 2D rotate) | yes | no | no | no |
| Pin hover scale and glow | yes | yes | no | colour and outline only |
| Zoom-to-pin on confirm | yes | yes | instant swap | instant swap |

Low tier and reduced motion both keep the full painted depth and pins and
simply stop them moving.

A downgrade from the frame monitor takes effect **live**: `tier` is read from
the store, so the mode changes under an open map and the motion values are
parked on the spot.

Three rules keep this cheap, and all three are load-bearing:

- **Transform and opacity only.** The planes move; the artwork never changes,
  so each plane rasterises once. No blur, no backdrop-filter, no clip-path on
  anything full-viewport.
- **Motion values, not state.** The pointer offset is a `useMotionValue`
  through a `useSpring`. `useState` here would re-render the map on every move.
- **One update per frame, no layout reads.** The handler coalesces through
  `requestAnimationFrame` and uses a rect cached on `pointerenter`.

### The 3D stack that did not survive

`perspective` + `preserve-3d` + per-plane `translateZ` measured **30fps, 59–78%
slow frames, and self-downgraded even at 1×**. Promoting the planes with
`will-change: transform` changed nothing. The identical five planes under a 2D
transform measure 59.9fps / 0% slow. If someone proposes real 3D here again,
this is the number to beat.

Measured at 6× throttle, sweeping the pointer across the map for two seconds:
**59.9 fps, 0% slow frames, no tier downgrade**, on both high and medium.

## Testing under 6× CPU throttle

Required for anything touching the map, the intro, or a full-screen overlay.

1. `npm run dev`, open the site.
2. DevTools → **Performance** → gear icon → **CPU: 6× slowdown**.
3. Record while triggering the transition. For the intro, run `__replayIntro()`
   in the console and reload first.
4. Read the frame chart. The bar to clear is the project's own:
   **fewer than 35% of frames over 25 ms.**

Verify the throttle is actually applied before trusting a result — a
busy-loop timing comparison between 1× and 6× should show roughly a 6×
slowdown. A measurement taken with the throttle silently off looks great and
means nothing.

Current measurements, all at 6×: tab switching, map open, map close and the
nav hover effect each hold 59.9 fps with 0–2% slow frames.
