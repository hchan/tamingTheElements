---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A World Tour player who leaves at an awkward moment keeps a won fight and gets nothing twice

## Goal

Try each leaving moment with the real tour modules and fake storage: reload or tab close between the knockout and the result screen,
on a result screen before Continue, Back or Escape there, Continue pressed twice, leaving after a retry, leaving mid-fight, and
reloading after the last stop, including a save still in flight. Fix only faults a player would notice.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-arena.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/arena-match-end.ts`
- `src/game/scenes/launch.ts`
- `ideas/brainstorm/tour-leave-anytime-1228.md`

## Progress

- Read the finished save ideas; the knockout to result screen beat is the one moment not covered yet.
