---
status: done
added: 2026-11-28
---

# Settings: do Save and Back stay visible at 1280x720 with every section open?

The idea file named in the brief was not in main (c4cabb08), so this one records the open item.

## Measured 1280x720

Headless Chromium, vite dev on a free port, all 4 `<details>` open (script `.scratch/settings-1280/measure.mjs`, shot `settings-1280x720.png`). Page height 2517 px, so the page scrolls (scrollY max 1797).

- Before: the bar is the last child of the form (idea-b72, Back/Save last in tab order) with `position: sticky; top: 0`, so it only showed after scrolling to the end. At load Save was at y 2444-2494 and Back at the same y, off screen; reachable by scrolling, hit-testable once scrolled (Save 150,647 102x50; Back 28,647 102x50).
- After (`bottom: 0` added, plus `scroll-padding-bottom: 88px`): at load Save 150,655 102x50 and Back 28,655 102x50, bar bottom 720 (on screen); after scrolling to the end the same boxes as before. Both hit-testable.

Fix in `src/ui/styles/main/16-settings-sections.css`; pinned by `tests/repo/settings-bar-pinned-css.test.ts`.

Follow-up: `tests/e2e/keyboard.spec.ts` Shift+Tab no-overlap spec (long gate) was not run here; run it on the next nightly to confirm the bottom-pinned bar does not cover focused controls.
