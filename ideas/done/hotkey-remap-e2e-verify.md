---
status: done
priority: high
added: 2026-12-12
---

# Verify e2e specs edited by the hotkey remap on the PC

## Problem

The default hotkey remap (7fcd01811) edited Tag e2e specs to press Digit9/Digit0 without running them.

## Result (PC, short lane, 2026-12-12)

27 of 30 tests pass: arcade-charge, arcade-local, arcade-tag, tag-bench-cooldown-shot, tag-busy-line, tag-dmg-number-shot, tag-entry-wall, tag-out-stinger-shot.
ghost-bar-shot (3 tests) fails on "ghost bar pixels settle to zero" (the 1v1 test presses no remapped key). The same spec at the pre-remap commit 2b4e208 also fails 3/3 on the PC, so the failure is not caused by the remap. Follow-up: separate ghost-bar-shot drain/screenshot timeout fix.

## Test

`pnpm e2e -- <the nine specs>` via the router.
