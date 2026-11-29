# ADR 0008 — The map illustration renders on every tier

**Status:** Accepted
**Date:** 2026-11-29
**Supersedes:** the `mapBackdrop` step of [ADR 0003](0003-performance-tiering.md)

## Context

ADR 0003 dropped the map's illustration and pins on the `low` tier, leaving
the destination list. In practice that hid the map from Brave users on iPhone:
with fingerprinting protection on, the map did not show, and turning the
protection off brought it back. The tier is built from the core count and
device memory, which privacy tools alter or block. The exact value Brave
reported was not measured.

A rule that hides navigation based on values a browser is allowed to fake
cannot be trusted.

## Decision

The map, its illustration and its pins render on every tier. The tier only
takes motion away: on `low` the map is static, with no parallax, hover effects
or travel zoom. The ladder is now `backgroundFx` first, then the tier falls to
`low`. Missing or invalid core and memory values count as `mid`.

## Consequences

Every visitor gets the same map. A genuinely weak device now renders the
static SVG skyline too. It is drawn once and does not move on `low`, so the
cost should be a one-off paint, but this has not been measured on a low-end
phone.
