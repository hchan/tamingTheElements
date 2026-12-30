---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# An Online rating that cannot be saved is said, not dropped in silence

## Goal

Find faults in saved progress when storage misbehaves: a write refused after a win.

## Files

- `src/game/app/online-ladder.ts`
- `src/game/app/online-ladder-save-fails.dom.test.ts`
- `docs/qa-regressions/2026-12-30-online-rating-save-fail-silent.md`

## Outcome

One fault. When the save could not be read or written after a ranked match, the result was left out of the rating with
nothing said. The notice banner now says so. There is no retry. Test: `src/game/app/online-ladder-save-fails.dom.test.ts`
(two of its tests fail on the old code).

Not proven: no browser run and no real match; the full disk is simulated on a fake IndexedDB.
