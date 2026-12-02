---
status: done
added: 2026-12-02
sim: no
size: S
---

# Pause button and Versus ability line below the 14 px text floor

## Problem

Two player-facing rules sit under the repo's 14 px floor and no `max(14px` rule covers them: `src/ui/styles/main/02-menu-controls.css:100` sets `.pauseButton { font-size: 13px }` (the in-match pause button), and `src/ui/styles/main/06-versus-picker.css:134` sets `#arcadePick .vsAbilities { font-size: 0.75em }` (the Versus picker ability line, about 12 px at 16 px base). The `.vsAbility` chips inside are floored by `picker-min-text.css`, but the group font-size still sets the line box and gap units.

## Proposed fix

`.pauseButton` gets `font-size: 14px` (it already has `min-height: 44px`, so it still fits). `#arcadePick .vsAbilities` gets `font-size: max(14px, 0.75em)`. Only those two CSS files change.

## Test

`tests/repo/pause-vs-abilities-min-text-css.test.ts` reads both files and asserts the two declarations; it fails on main. Visual check through the existing e2e specs that show the pause button and the Versus picker.
