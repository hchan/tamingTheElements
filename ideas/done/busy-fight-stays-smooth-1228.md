---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The busiest 3v3 sim tick is far under budget, and the HUD no longer redraws unchanged text every frame

## Goal

A live 3v3 fight with traps, swarms, damage over time, weather, Supers, assists and combat text should not cost so much per tick
or per drawn frame that a player feels a stutter. Measure the sim cost and the drawing cost, then fix real causes in the drawing
code.

## Outcome

Phaser redraws a text's canvas and uploads it to the GPU on every `setColor`, changed or not. The foe tray, magic orbs, SUPER
labels, round banner and name cards and bench regen words wrote their colour every frame, the tag countdown wrote it with each new
number, and a status chip with words too long for it was re-measured and redrawn twice every frame. All now write only a change.

| What | Before | After | How known |
| --- | --- | --- | --- |
| Sim tick: mean / p99 / worst, 120 3v3 matches, 667,752 ticks | 0.014 / 0.032 / 2.7 ms | not changed | measured in Node, load1 about 6; worst is tick 0 of the first match |
| Worst hero by mean tick | ishimi, 0.016 ms | not changed | measured, same run |
| Rollback extras per tick: snapshot / hash | 0.0014 / 0.029 ms | not changed | measured |
| HUD text redraws per frame, mean / p99 / max | 9.4 / 20 / 36 | 2.7 / 12 / 28 | counted in the fake scene, 4 3v3 matches, 9047 frames |
| Too-long status chip, redraws over 60 still frames, 4 chips | 480 | 0 | counted in the unit test |
| Objects created / destroyed per frame after warm-up | 0.07 / 0 | 0.07 / 0 | counted |
| Time saved per frame | | about 0.3 to 2 ms | estimate, at 0.05 to 0.3 ms per redraw |

Of the 2.7 redraws left, 2.0 are `src/game/hud/assist-indicator.ts`, which was off limits here. The exact change: import
`setTextColor` from `./text-color` and write `setTextColor(t, highContrast ? '#ffffff' : '#c8c0d8').setAlpha(...)` instead of
`t.setColor(...).setAlpha(...)`. The HUD made 1 or 2 DOM writes in a whole run, and no listener was left after a fight.

Tests: `src/game/hud/idle-redraw.test.ts`, `src/game/hud/round-view.cards.test.ts`, `src/game/hud/tag-view.test.ts`.

Unproven: the real cost of one redraw and the Arena's GPU cost (no browser run). A hero name cut short beside the SUPER label would
still be re-fitted every frame; it was not seen at 1280 with estimated text widths.

## Files

- `src/game/hud/text-color.ts`
- `src/game/hud/idle-redraw.test.ts`
- `src/game/hud/foe-tray.ts`
- `src/game/hud/magic-orbs-view.ts`
- `src/game/hud/hud-life-row.ts`
- `src/game/hud/hud-classic-row.ts`
- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/round-view.ts`
- `src/game/hud/round-view.cards.test.ts`
- `src/game/hud/tag-view.ts`
- `src/game/hud/tag-view.test.ts`
