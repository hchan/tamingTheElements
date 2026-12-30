---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A World Tour win could be lost when two tabs saved at the same moment

## Goal

Run World Tour run, clear-count and Daily writes from two tabs in random order with some writes refused. Every tab noted its
uncounted wins in one shared slot, so one tab's saved win forgot the other tab's refused one, and two refused wins became one.

## Files

- `src/game/app/tour-clear-notes.ts`
- `src/game/app/tour-clears.ts`
- `src/game/app/tour-clears-two-tabs-1230.test.ts`
- `src/game/app/tour-run-daily-two-tabs-1230.test.ts`

## Outcome

Each win write has its own entry, and a tab removes or marks only its own. Test:
`src/game/app/tour-clears-two-tabs-1230.test.ts` (all three cases failed before the fix). The run and Daily interleavings
(`src/game/app/tour-run-daily-two-tabs-1230.test.ts`) found no fault. The window is a few milliseconds wide; no browser run.
