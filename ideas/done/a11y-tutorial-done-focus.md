---
status: done
added: 2026-12-01
---

# Tutorial done moves focus to Back to Help

## Problem

When practice completes, showDone relabels Skip to Back to Help but focus stays where it was (body in a battle), so a keyboard player has no obvious next key.

## Proposed fix

Focus #tutorialSkip (preventScroll) in showDone (the existing aria-live on #tutorialPrompt already announces completion; none added on the title, to avoid a double announcement). Escape still leaves.

## Test

tutorial-overlay.dom.test.ts: showDone makes #tutorialSkip the active element; red without the change.
