---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A Survival fight that starts in an unfocused window waits paused, and a shorter run is never called a new best

## Goal

Play whole Survival runs in DOM and unit tests (carried life, streak and best, ending, a new run). Two faults found by reading:
the next fight starts by itself, so in a window that lost focus between fights it runs unwatched (no blur arrives) and ends the
run; and a run shorter than a best stored meanwhile by another tab is called "New best!".

## Files

- `src/game/scenes/arena-pause.ts`
- `src/game/scenes/arena-pause.test.ts`
- `src/game/scenes/leave-window.dom.test.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/app/arcade-survival.dom.test.ts`
- `src/game/app/survival-whole-run.dom.test.ts` (new)
- `ideas/done/survival-whole-run-1228.md`

## Acceptance

Each fault has a test that fails before its fix; a whole-run test through the Tour screen passes.

## Outcome

Both faults fixed. A local fight that mounts without focus opens the pause menu at once (this covers every local mode, not only
Survival): `src/game/scenes/leave-window.dom.test.ts`, `src/game/scenes/arena-pause.test.ts`. The end card reads the stored best
after the run, so another tab's longer streak shows as "Best: N wins": `src/game/app/arcade-survival.dom.test.ts`.
A whole run of 40 wins, Give up, a new run and a draw through the Tour screen found nothing else:
`src/game/app/survival-whole-run.dom.test.ts`. No browser run; Playwright's Chromium turns focus emulation on for every page.
