---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Shots, bench heal numbers and ending statuses from the last round no longer show in the next one

## Goal

Play real rounds (1v1 and 3v3) through the real view and HUD modules under a stubbed Phaser,
end them by knockout, time over, double knockout and in the middle of a Super, a root, a trap, a
shot in flight, a gem buff, an assist call and a tag, and check that the next round starts clean.
Deliberate carry-over (Super meter, round wins) stays.

## Outcome

Two view faults found and fixed, each with a test that failed before the fix:

- A shot still in the air at round start left an impact and a fading copy in the next round
  (`src/game/views/pose-layer-rounds.test.ts`).
- A bench heal number landing just before time over stayed on its chip into the next round
  (`src/game/hud/bench-support-rounds.test.ts`).

A third fault, fixed the same way: a status removed by the round reset was drawn as expired, so its shrinking ring, embers
and expiry sound played on the hero in the new round. Both views now forget their statuses when the round number changes
(`src/game/fx/status-fx-view.test.ts`, `src/game/fx/status-ring-view.dom.test.ts`; both failed before the fix). A status that
ends inside a round still shows and sounds its end.

Unproven: the wider comparison of a busy and a quiet first round used random button presses on
8 seeds each of 1v1 and 3v3 and was not kept, so there is no targeted case for each of Super,
root, trap, gem buff, assist call and tag. No real-game screenshot was taken.

## Files

- `src/game/views/pose-projectiles.ts`
- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-rounds.test.ts`
- `src/game/hud/bench-support-wiring.ts`
- `src/game/hud/bench-support-rounds.test.ts`
- `src/game/fx/status-fx-view.ts`
- `src/game/fx/status-ring-view.ts`
- `src/game/fx/status-fx-view.test.ts`
- `src/game/fx/status-ring-view.dom.test.ts`
- `src/game/hud/assist-indicator.ts`
- `src/game/hud/idle-redraw.test.ts`
- `ideas/done/every-round-starts-clean-1228.md`
- `src/game/hud/text-color.ts`
- `src/game/hud/foe-tray.ts`
- `src/game/hud/magic-orbs-view.ts`
- `src/game/hud/hud-life-row.ts`
- `src/game/hud/hud-classic-row.ts`
- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/round-view.ts`
- `src/game/hud/round-view.cards.test.ts`
- `src/game/hud/tag-view.ts`
- `src/game/hud/tag-view.test.ts`
- `ideas/done/busy-fight-stays-smooth-1228.md`
- `tests/e2e/arena-smoke.spec.ts`
- `tests/e2e/support/transient-nav.ts`
- `tests/repo/e2e-transient-nav.test.ts`
- `ideas/done/arena-canvas-late-once-1228.md`

