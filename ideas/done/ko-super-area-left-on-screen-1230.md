---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A knocked-out caster's super stayed painted over the K.O.

## Goal

Check the in-fight effect views across knockout, tag-out and round end.

## Outcome

When the last hero of a team was knocked out in the middle of a super, the sim froze the round without a `superEnded`,
so the damage area stayed on screen until the next round. The fight view now hides the area of a knocked-out caster
(`src/game/fx/super-area-ko.test.ts`, every hero with a super; failed before the fix). The area is hidden, not dropped,
so an online rollback of the knockout brings it back.

Checked once in the real game on the PC with a temporary spec (not kept).

## Files

- `src/game/fx/super-area.ts`
- `src/game/fx/super-area-ko.test.ts`
