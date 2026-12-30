---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Closing the online Leave prompt with B also used the second ability

The match keeps running under the prompt and the fight reads the pad, so the B press that closed it was also an ability.

## Outcome

That one B press is now the prompt's until B is let go (`game/platform/input/pad-leave-close.ts`); a B held from before the
prompt opened, and A, act as before. Test: `src/game/app/online-leave-close-pad-1230.dom.test.ts`. The same file shows a
Board contest started by holding A does not attack (no fault there). Not tried with a real gamepad, browser or online match.
