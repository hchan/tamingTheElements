---
status: done
added: 2026-12-02
sim: no
size: S
---

# Assert gust chip label clears the foe box

## Problem

In tests/e2e/hazard-foe-overlap.spec.ts the gust chip-label fix (chipClearY, branch worktree-agent-a3f747a856819ee38) is checked only by a screenshot; nothing asserts the label rectangle clears the foe's padded box.

## Proposed fix

Expose the label bounds through a test probe and assert no overlap with the foe's padded box.

## Test

Extend hazard-foe-overlap.spec.ts with the overlap assertion.
