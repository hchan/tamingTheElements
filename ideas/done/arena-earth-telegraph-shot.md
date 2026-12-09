---
status: done
added: 2026-12-02
sim: no
size: S
---

# Arena earth stage: a floor shot with a trap or telegraph in view

## Problem

The four-stage floor review (`tests/e2e/arcade-floor-contrast-shots.spec.ts`) takes only an idle and a super shot per stage (lines 39-42: heroes placed at x 500 and 900, `step(150)`, then `shot('idle')` and `shot('super')`). No trap is laid and no telegraph is on screen in any of the four stages, and the art director found none in view on earth. How readable a telegraph or trap decal is on the earth floor is therefore unchecked; earth was already flagged weak for fire and earth telegraphs (`ideas/done/qa-r22-fire-earth-telegraph-still-weak.md`).

Other specs already show how a trap is laid: `tests/e2e/trap-art.spec.ts:46-62` presses KeyZ with `stepLive(1)`, moves the hero away (`place(me.id, 520, 560, 0)`), then `stepLive(14)` for the arming decal and `stepLive(30)` for the armed decal, asserting `arena.traps()` kind and label.

## Proposed fix

In `arcade-floor-contrast-shots.spec.ts`, after the `super` shot, add an `earth` only branch (rokcore, stage 3): lay a trap as `trap-art.spec.ts` does (dismiss the first-run "Got it" card first, as line 49 there), take a `trap-arming-earth` and a `trap-armed-earth` shot through the existing `shot()` helper, and assert `arena.traps()` is non-empty with the expected kind. Optionally loop over all four stages once earth works.

## Test

The spec is the test: it fails if no trap is laid (`traps()` empty) and attaches the two new shots for the art-director review. Long gate (visual, no `@smoke`); run with `pnpm e2e -- tests/e2e/arcade-floor-contrast-shots.spec.ts`.

## Result (2026-12-02)

Earth-only branch added (trap arming and armed shots, asserts a trap is laid). Verdict on the sand floor: the armed trap decal is a small tan spike disc and reads weakly against the sand; the teal crystal and the red foe ring read clearly. Shots: trap-arming-earth.png, trap-armed-earth.png. Follow-up: a stronger trap decal outline on earth.
