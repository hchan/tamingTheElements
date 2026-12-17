---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# cinematic-screen-heading-one

## Goal

axe reports moderate `page-has-heading-one` on #storyMode and #newGame: `cinematicScreen` in `src/game/app/flow-screens.ts` mounts no h1. Add a visually hidden `h1.srOnly` (class exists in `src/ui/styles/main/01-base.css`) with player-facing words only (no Classic, Arcade, ruleset or Capture).

## Test

DOM test in `src/game/app/flow-screens.dom.test.ts`: both screens have exactly one h1; the WebGL-error and failGame error paths still have exactly one h1.

## Acceptance

axe finding gone on both routes; exactly one h1 on every path.
