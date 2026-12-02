---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Help panel done chip below the 14 px text floor

## Problem

`src/ui/styles/help.css:320` sets `.helpDoneChip` to `font-size: 0.75em`, about 12 px in the help panel, below the repo's 14 px floor for player-facing text on desktop. No `max(14px` rule covers it (`grep max(14px src/ui/styles/help.css` is empty). The scout also named `.helpMoveList` (`help.css:322-324`), but that rule sets only a margin and no font-size, so it inherits the panel size and needs no change.

## Proposed fix

In `src/ui/styles/help.css:320` change to `font-size: max(14px, 0.75em);`. help.css only.

## Test

`tests/repo/help-min-text-css.test.ts` reads help.css (comments stripped) and asserts the `.helpDoneChip` rule uses `max(14px, 0.75em)`. It fails without the fix. Visual: `pnpm e2e -- tests/e2e/help-shot.spec.ts tests/e2e/help-controls.spec.ts`, read the 1280x720 PNG.
