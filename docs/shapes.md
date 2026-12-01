# Shapes

Four primitives. Use one of them; don't add a new cut shape. Colours come from
theme tokens in [`src/index.css`](../src/index.css), defined for both themes,
so a primitive has the same shape in light and dark.

## Navigation tab: `.slant-tab`

Desktop nav rail and the map's destination list.

| | |
| --- | --- |
| Shape | right end slanted: `--tab-cut` 16px |
| Size | `--tab-h` 40px, 48px on touch; padding `0 24px 0 16px`; `--tab-gap` 8px |
| Fill | on `::before`, so the focus ring is never clipped |
| Label | `TAB_LABEL` from `buttonStyles.ts` |
| Rest | transparent |
| Hover | `--raised`, label shifts 4px; dark slides the fill in behind a 4px `--danger` edge |
| Active | `[aria-selected="true"]` or `.is-active`: `--accent-strong`, 4px `--marker` bar |
| Focus | 2px `--focus` ring, 2px offset |
| Tokens | `--accent-strong`, `--raised`, `--marker`, `--focus`, `--on-accent`, `--rail`, `--rail-edge`, `--rail-icon` |

The mobile bottom bar is not this primitive: its tabs are plain rectangles.

## Pin tag: `.slant-tag`

The label above each map pin. A label, not a control: the pin button holds it.

| | |
| --- | --- |
| Shape | right end slanted: `--tag-cut` 8px |
| Pin | diamond, 2px border, 44px (32px from `md`) |
| States | unselected, `.is-selected`; dark styles them through `.map-tag` and `.map-pin` |
| Tokens | `--blue-page`, `--blue-ink`, `--danger`, `--rail`, `--on-accent` |

## Action button: `.action`

Every button that does something: primary, secondary, icon-only.

| | |
| --- | --- |
| Shape | notched top-right corner: `--action-notch` 8px |
| Layers | `::before` edge, `::after` fill 1px inside it, both behind the content |
| Default | `--action-h` 40px, 48px on touch; padding `0 16px` |
| Compact `.action-sm` | `--action-h-sm` 32px drawn, 44px tap area on touch (`--action-hit-y`) |
| Icon-only `.action-icon` | square at `--action-h` |
| Header pair | `.action-sm.action-chip` with `.action-map` (`--action-map-w` 64px) or `.action-toggle` (`--action-icon-w` 40px, 44px tap area); `--action-inset` 16px, `--action-gap` 8px |
| Pairs | same size, 8px gap (`gap-2`) |
| Rest, hover | colour change only, 150ms; hover only with a fine pointer |
| Focus | 2px ring, 2px offset |
| Disabled | 40% opacity (`buttonClassNames`) |
| Motion | the global reduced-motion rule removes the transition |

| Role | Class | Tokens |
| --- | --- | --- |
| Primary (filled) | `.action-primary` | `--action-bg`, `--action-fg`, `--action-bg-hover`, `--action-fg-hover` |
| Secondary (outlined) | `.action-secondary` | `--action-secondary-bg`, `-fg`, `-border`, `-bg-hover`, `-fg-hover`; ring `--action-focus` |
| Header | `.action-chip` | `--action-chip-bg`, `-fg`, `-bg-hover`, `-fg-hover`, `-focus` |
| Inert stand-in | `.action-muted` | `--accent-tint`, `--surface`, `--ink-muted` |

Use `<Button>` or `<LinkButton>` (`variant="primary"` or `"ghost"`), or
`buttonClassNames()` on another element. Writing the classes by hand, also give
the element a position (`relative`, `absolute`), because `.action` sets none.
Don't add height, padding, background or text-colour utilities: `.action` owns
them.

## Container: `.notched`, `.bladed`

Cards, panels, frames, empty states.

| | |
| --- | --- |
| Shape | 16px cut: `.notched` top-right, `.bladed` bottom-left (`Panel`) |
| Edge | 1px (`--edge-w`), colour `--edge`, default `--border` |
| Fill | `--fill`, default `--surface` |
| Card states | hover: `--danger` edge, `--raised` fill, lift; dark adds a bottom slash (`.card-slash`) |

Defined as Tailwind utilities in [`tailwind.config.js`](../tailwind.config.js).

## Dark-mode layout: the deck

Not a fifth cut shape: plain rectangles, dark mode only, around the tab content.

| | |
| --- | --- |
| Page card | `.dark-card` on the tab content: opaque `#0E0E10` fill on a `::before` reaching `--card-bleed` past the content (16px, 8px below 768px), so the layout never moves |
| Resting cards | `.dark-deck-card`, two behind the page: `#1A1A1E` fill, 10px and 20px down-right, tilted back up to -1.5° / -3° around the top-right corner, capped by page height so the bottom swings out at most 12px / 24px (`DECK_POSES`, `restingPose`); hidden below 768px |
| Edges | all three: 2px `--deck-edge` (box-shadow), the drifting stripes' dark red (`--stripe` at `--stripe-alpha`, 0.07), so the content cards' off-white borders stay the brightest outlines |
| Motion | the page card never moves at rest. The resting cards (`RestingDeck`, `DeckCard`) lean toward the mouse (8px back, 4px front, at most 0.5° more tilt) and the top one peeks out 6px while a nav item is hovered or focused, on springs; desktop mouse and high tier only, frozen while the map is open. They hold still during a tab change: the pull (`darkCards.ts`) moves only the old page, which tucks back and fades into the top resting card, and the new page, which slides out from behind them and swings to the front |

## Inventory

| File | Element | Shape | Role |
| --- | --- | --- | --- |
| `App.tsx` | Map | action, compact | header |
| `ThemeToggle` | theme toggle | action, compact | header, icon-only |
| `MapScreen` | Close | action | secondary |
| `MapScreen` | Travel | action | primary |
| `ResumeTab` | Download PDF | action | primary |
| `ResumeTab` | Open in new tab | action | secondary |
| `ProjectDetail` | View Live (only with a `link`) | action | primary |
| `ProjectDetail` | Back, Source | action | secondary |
| `ProjectDetail` | Repo coming soon (`PendingLabel`) | action | inert |
| `DemoPanel` | Launch demo | action | primary |
| `DemoPanel` | Open in new tab | action | secondary |
| `DemoPanel` | previous, next screenshot | action, icon | icon-only |
| `ImageLightbox` | Close | action | secondary |
| `CertificateCard` | Verify | action | secondary |
| `AboutTab` | email, LinkedIn | action | secondary |
| `Nav` (desktop), `MapScreen` list | destinations | navigation tab | navigation |
| `Nav` (mobile) | bottom bar tabs | plain rectangle | navigation |
| `MapScreen` | pins | diamond with pin tag | navigation |
| `ProjectCard`, `CertificateCard`, `RepoCard` | whole card | container | container |
| `SliceTransition` (dark) | tab page and its two resting cards | plain rectangle (the deck) | layout |
| `ProjectCard` | View Repo | plain text | text link |
| `IntroSequence` | Skip | plain text | text link |
| `DemoPanel` | carousel dots | small skewed bars | position indicator |
| `DemoPanel` | screenshot (opens the viewer) | plain image | content |
| `DemoPanel`, `ResumeTab` | video and PDF controls | browser native | native |
