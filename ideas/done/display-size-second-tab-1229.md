---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A second tab's Display Size, Reduce motion and High contrast show on the open page

## Problem

With the game open in two tabs, a Display Size, Reduce motion or High contrast saved in one did not show in the other until a
reload (or a visit to Settings), though key changes already followed.

## Outcome

The open page applies them when the other tab writes the save (`src/game/app/main.ts`). A damaged value there leaves a
usable size. Test: `src/game/app/main-other-tab-look.dom.test.ts` (failed before the fix). No browser run or screenshot.
