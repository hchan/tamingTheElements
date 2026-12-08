---
status: done
added: 2026-12-02
sim: no
size: S
---

# Arena: bottom tutorial hint nearly invisible on the fire and earth stages

## Problem

The art director found the tutorial hint at the bottom of the arena nearly invisible on the fire and earth stages (warm, mid-dark floors). The candidates in code, to be identified on a real screenshot first:

- The Phaser capture/Snag hint `drawHint` in `src/game/hud/action-bar-view.ts:375-387`: bold 17px Georgia, `color: '#d8c89a'` on `backgroundColor: '#0b0a09e0'`, depth 102. It has a plate, but the text is a tan close to the fire and earth floor hues.
- The first-run card `#firstRunHint` (`src/game/app/first-run-hint.ts:240-252`), already pinned at about 16:1 by `tests/repo/first-run-hint-css.test.ts` (`ideas/done/qa-r118-first-run-hint-contrast.md`), so unlikely to be it.
- The tutorial lesson card (`src/ui/screens/tutorial-overlay.ts:56-62`) sits at `top:94px`, not at the bottom.

Neither a text shadow nor a stroke is set on the Phaser hint, and its plate is 0xe0 alpha (88%), so a bright floor shows through.

## Proposed fix

Screenshot the hint on fire and earth (play-local skill, headless) and name the exact element. Then give it a solid, opaque plate (alpha ff) with a 1-2 px element-neutral border, and a text stroke or shadow (`setStroke('#000', 3)` / `setShadow`) on the Phaser text; raise text to the bone colour used elsewhere (`#f6efe2`). Keep the change in one file (action-bar-view.ts is a shared file: one agent at a time).

## Test

Add a contrast check: a pure helper test that computes WCAG contrast of the hint text colour against the plate colour (as `first-run-hint-css.test.ts` does for the DOM card) and asserts at least 7:1, plus a headless shot on the fire and earth stages in `tests/e2e/arcade-floor-contrast-shots.spec.ts` showing the hint (long gate, visual).
