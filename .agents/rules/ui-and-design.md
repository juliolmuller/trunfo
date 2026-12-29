# UI and design

## Tone: relaxed, but sober

Trunfo is played among family, often late at night, with laughs and arguments over the score. The app should feel like part of that table: warm and playful, never childish or noisy. It is still the scoreboard everyone trusts, so numbers and status must always be clear at a glance.

In practice:

- **Playful in the details, serious in the data.** Personality goes into color accents, the card-game motif, illustrations, empty states, micro-interactions and copy. Scores, bids and whose turn it is are shown plainly, with strong hierarchy and no decoration that competes with them.
- **A card-table identity.** Draw on the game itself (card suits, felt, chips, the paper scoresheet) as a subtle motif, not as a theme park.
- **Restrained motion.** Short transitions that explain what changed (a score going up, a turn passing on). No motion for its own sake. Respect `prefers-reduced-motion`.
- **Pages change like in an Android app.** Every route moves through `PageTransition` ([D27](../../docs/decisions.md#d27-pages-change-with-androids-own-motion)), so a new page needs nothing of its own. What stays fixed on screen while pages change is named in `fixedLayers.ts`, and durations and easings come from `theme/motion.ts`.
- **Celebrate lightly.** Hitting a bid or winning the match can get a small moment of delight. Missing one should never feel like an error.
- **Few colors, used with intent.** One primary accent, one secondary, and the semantic colors for success, warning and error. Positive and negative scores need a color *and* a sign, never color alone.
- **Light and dark themes.** Follow the system preference by default and let the player switch.

## MUI as the base

- Use MUI components first. Write a custom component only when MUI has nothing close, and build it from MUI primitives and the theme.
- All visual decisions live in the MUI theme: palette, typography, shape, spacing, breakpoints and component defaults. Components use theme tokens (`theme.palette`, `theme.spacing`), never literal colors, sizes or font names.
- Customize appearance through the theme's component overrides and variants before styling a single instance.
- Use MUI icons. Do not mix icon sets.
- An action a page adds to the top bar goes through `AppBarActions`, so the layout knows nothing about the page.
- Keep the look distinct from stock Material Design: a custom palette, type scale, shape and component defaults are expected.
- A list of the match's players shows them with `LinkedPlayerBadge`, so each opens their page ([D29](../../docs/decisions.md#d29-each-player-has-a-page-inside-the-match)). The exception is the owner's rows while bidding and scoring ([D48](../../docs/decisions.md#d48-names-dont-leave-the-owners-entry-screens)).
- Charts that tell hits from misses use the `outcome` colors of the theme, always with a label.

## Responsive: mobile first, desktop well used

Two main contexts:

- **A player's phone at the table** (the most common). One hand, portrait, quick glances between card plays. Primary actions in thumb reach, large touch targets (at least 48×48 px), no hover-only interactions, no horizontal scrolling.
- **The owner's laptop or a shared screen.** The owner may run the match from a laptop, or cast the scoreboard to a TV for everyone. Wide screens should show more at once: the scoreboard in a resizable side panel ([D17](../../docs/decisions.md#d17-the-scoreboard-is-a-resizable-side-panel-on-wide-screens)), with the current hand and the history beside it, with larger numbers readable from across the room. Do not just stretch the phone layout.

Rules:

- Design and build for the smallest screen first, then add layouts at MUI breakpoints.
- What sits beside the scoreboard panel, or in a column, is laid out by its own width with a container query (`'@720'` in `sx`), not by the screen's: the panel can leave a phone's width on a laptop.
- Test every screen at least at 360 px wide (small phone), a tablet width, 900 px (where the side panel comes in) and 1280 px or more.
- Tables with many players (up to 20) must stay readable on a phone: sticky player names, horizontal scroll inside the table only, or a card layout instead of a table.

## PWA

The app must be installable and feel native once installed:

- A web app manifest with name, short name, description (in Portuguese), theme and background colors, and icons including maskable ones.
- A service worker that caches the app shell and static assets, so the app opens instantly and offline. Match data still needs the network; when offline, show the last known state and say it may be out of date.
- When a new version is deployed, tell the player and let them reload, instead of reloading under them in the middle of a hand.
- A message from the app itself, such as a new version or the offer to install, goes through `AppPrompts`, which shows one at a time.
- Standalone display, a correct theme color for the status bar, and safe-area insets on phones with notches.

## Accessibility

Target [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA.

- Text contrast of at least 4.5:1, and 3:1 for large text and UI components, in both themes.
- Everything works with a keyboard, with a visible focus indicator.
- On the match page, numbers are entered with `useNumberKeys` and the main action of a phase is an `EnterButton`, run with Ctrl + Enter ([D53](../../docs/decisions.md#d53-ctrl--enter-moves-the-match-on)), so the keyboard works the same everywhere ([D24](../../docs/decisions.md#d24-the-owner-runs-a-hand-from-the-keyboard)). A new key goes through `useLetterKeys` for a letter or `useKeyTarget` for any other, never a listener of its own, and is listed in `shortcuts.ts`.
- Every control has an accessible name in Portuguese. Icon-only buttons need an `aria-label`.
- Live changes that matter (a new turn, a score update) are announced to screen readers through a polite live region.
- Information is never conveyed by color alone.
- Do not disable zoom.
