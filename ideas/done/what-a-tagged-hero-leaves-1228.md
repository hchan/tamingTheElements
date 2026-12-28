---
status: done
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---
# A partner who tags in no longer shows the old hero's power-up chip, ready flash or burn line

## Goal

In 2v2 and 3v3 Versus fights, after a tag, a knockout swap or an assist leaving, leftover shots, ropes, traps, charges,
Super meter, cooldowns, statuses and spoken lines must belong to the right hero, in the sim and in the HUD. Fix what is
wrong outside `src/core`; report what is wrong inside it.

## Outcome

Three bugs fixed outside the sim, each with a test seen failing on the old code.

- A gem power-up chip stayed under a partner of another element, whom it does nothing for
  (`src/game/hud/gem-buff-chip.test.ts`).
- An ability box flashed "ready" only because a tag put a hero with a ready box in place of one still cooling
  (`src/game/hud/action-bar-view.test.ts`).
- The screen reader said "You are burning" about a partner burning on the bench (`src/game/scenes/arena-feeds.test.ts`).

## Left for a sim change

- Knockback waits on the bench. `performSwap` in `src/core/sim/systems/swap.ts` never clears `kbVx` and `kbVy`, and a
  benched hero does not step them. Reproduction: set the active hero's `kbVy` to -224, tag out, wait 400 ticks, tag back:
  the hero slides about 100 px up with no input. Fix: just before `tagEntrance`, zero `ArcadeE.kbVx` and `ArcadeE.kbVy`
  of `to` (before it, because the entrance attack may set a lunge).
- A tag out of a Giant-grown hero places the partner high. `performSwap` takes `wFrom` and `hFrom` from `boxOfDef`.
  Reproduction: `growGiant` on the active wispera, tag to durrok: the partner's feet are 32 px above the giant's.
  Fix: use `s.w[from]` and `s.h[from]`.

## Left for the fx owner

- The Giant ring is drawn round a partner of another element. In `src/game/fx/gem-view.ts` pass `element: c.element` to
  each ring fighter, and in `src/game/fx/gem-giant-ring-view.ts` skip fighters whose element is not the stage's.

## Checked

150 bot fights with mashed tag, assist, Super, trap and Snag: no shot without a living owner or on the wrong team, no
cooldown booked by a benched hero, no charge, dash or block carried in by a partner.

## Files

- `src/game/hud/status-icons.ts`
- `src/game/hud/gem-buff-chip.test.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/scenes/arena-feeds.ts`
- `src/game/scenes/arena-feeds.test.ts`
