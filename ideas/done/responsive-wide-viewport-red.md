---
status: done
added: 2026-12-02
---

# responsive.spec red at ultrawide viewports

## Problem

Nightly red: tests/e2e/responsive.spec.ts:87 "canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash" at 2560x1440 and 3440x1440 ended in `expect(received).toBe(expected)`. The spec hard-coded a 1920x1080 backing store (`bw` 1280 * 1.5) while `pickResolution` (support-1440p-display, 9068f9c9d) renders a 1x 1440p window at resolution 2 (2560x1440).

## Proposed fix

Already fixed on main by d31e94f7f (nightly-rerun-responsive-tour-tile-1129): the spec derives the expected backing store from `pickResolution(dsf, w, h)`, the same rule the game uses. The expectation was wrong, the product is right. No code change in this WP.

## Test

`corepack pnpm e2e -- tests/e2e/responsive.spec.ts -g "canvas fits"` on main 24ba772: 8 passed (PC, 2026-12-02), including 2560x1440 and 3440x1440 ultrawide. Long gate (not smoke at these viewports).
