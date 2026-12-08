---
status: done
added: 2026-12-02
---
# Floor-contrast shot: faint hint or tutorial text

## Problem
The art director said a tutorial or hint toast is nearly invisible in the floor-contrast shot `idle-fire.png` (tests/e2e/idle-aura.spec.ts, canvas screenshot). `#tutorialCard` was already proven fine (rgba(10,10,14,.88) panel, white text), and `.firstRunHint` is pinned by tests/repo/first-run-hint-css.test.ts (solid #0e0c20, cream, 16px). So the faint element is something else: find it, measure it, fix it if real.

## Proposed fix
Identify the overlay by file:line. Candidate: `#arcadeKeysHint` (src/game/app/arcade-versus.ts keysHint): 11px white text with only a text-shadow, no backing panel. Give it a solid backing and at least 14px.

## Test
A dom test on keysHint (backing alpha, font size) that fails on the old style; the idle-aura e2e spec for the shot.
