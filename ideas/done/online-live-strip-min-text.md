---
status: done
added: 2026-12-02
sim: no
size: S
---

# Online live strip and store notice text under the 14 px floor

## Problem
Desktop player-facing text must be at least 14 px. In `src/ui/styles/main/22-online-live.css` the online live-strip chip (`.onlineLive .onlineStrip > #onlineLink.onlineChip`, line 31) and status (`#onlineStatus`, line 38) use `font-size: 0.75em`, and `#storeNotice` while a match is live or ended (line 152) uses `font-size: 12px`. No `max(14px` floor covers them.

## Proposed fix
Wrap each in `max(14px, <old value>)` in `22-online-live.css` only: `max(14px, 0.75em)` at lines 31 and 38, `max(14px, 12px)` (i.e. 14px) at line 152. Keep the 270 px left card 84 px above the action bar; check the extra wrapped line still covers no control.

## Test
`tests/repo/online-live-min-text-css.test.ts` asserts the three rules use the floor (fails without the fix). `tests/e2e/online-result.spec.ts` keeps its storeNotice overlap test passing; look at the live-match screenshot.
