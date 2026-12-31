---
status: done
added: 2026-12-31
priority: medium
size: S
sim: no
class: bug
---

# Widening the window during a super shows past the arena wall

## Goal

Find faults when the window is resized or leaves full screen at awkward moments in a fight.

## Outcome

One fault. The super cinematic holds the pan camera, so a window widened during it (or while paused mid-super) kept the old
centre and showed a dark block past the wall until the cut ended. The pan now clamps the held framing to the new width.
Test: `src/game/fx/arena-pan-held-resize.test.ts` (3 cases failed before the fix). Seen in a headless real game on the Mac,
window 1280x720 to 1800x720 with a fighter at the left wall: dark block before, gone after.

No fault proven in: super dim height (desktop views are always 720 logical px high), dim, band, scrim, action bar panel and
white flash widths, the low-life grain during pause (still re-stretched), action bar pointer mapping. Not tested: real
operating system full screen and Escape, a monitor change.

## Files

- `src/game/fx/arena-pan.ts`
- `src/game/fx/arena-pan-held-resize.test.ts`
- `ideas/done/super-hold-window-widen-1231.md`
- `docs/qa-regressions/2026-12-31-window-widened-during-super-shows-past-the-wall.md`
- `docs/QA-REGRESSIONS.md`
