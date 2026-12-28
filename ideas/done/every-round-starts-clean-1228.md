---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Shots and bench heal numbers from the last round no longer show in the next one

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

Still open, in `src/game/fx` (off limits to this work): statuses removed by the round reset are
drawn as expired, so a fading ring, embers and the expiry sound play on the hero in the new round.
Proposed fix, not tried, for both `src/game/fx/status-fx-view.ts` and
`src/game/fx/status-ring-view.ts`: keep `let round = -1;` in the mount function and start `draw()`
with `const r = view.arcade()?.round ?? 0; if (r !== round) { round = r; tracker.clear(); }`.

Unproven: the wider comparison of a busy and a quiet first round used random button presses on
8 seeds each of 1v1 and 3v3 and was not kept, so there is no targeted case for each of Super,
root, trap, gem buff, assist call and tag. No real-game screenshot was taken.

## Files

- `src/game/views/pose-projectiles.ts`
- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-rounds.test.ts`
- `src/game/hud/bench-support-wiring.ts`
- `src/game/hud/bench-support-rounds.test.ts`
- `ideas/done/every-round-starts-clean-1228.md`
