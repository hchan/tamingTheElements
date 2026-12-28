---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The fight result shows the health each side really lost, and Give up names the player who loses

## Goal

Compare every number and sentence on the result screens with what happened in real simulated fights, and fix what a player
would notice.

## Files

- `src/game/hud/round-result.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/hud/round-result.test.ts`
- `src/game/hud/round-result-view.test.ts`
- `src/game/app/result-damage-real-fight.dom.test.ts`
- `src/game/a11y/pause-dialog.ts` (merge resolution)
- `src/game/scenes/arena-input.ts` (merge resolution)

The merge of `worktree-agent-aa1acc0139db18208` brought that branch's own files; its ideas in `ideas/done` list them.
- `src/game/app/first-run-hint.ts`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/pause-holds-screen.dom.test.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/app/solo-second-pad.dom.test.ts`
- `src/game/app/solo-second-pad-setups.dom.test.ts`
- `src/ui/menu-keys.test.ts`
- `src/game/app/arcade-versus-leaks.dom.test.ts`
- `ideas/done/nothing-left-between-fights-1228.md`
- `src/ui/keyboard.ts`
- `src/game/app/held-press.dom.test.ts`
- `ideas/done/quick-presses-everywhere-1228.md`
- `src/game/a11y/pause-dialog.dom.test.ts`
- `src/game/app/online-pad-leave.ts`
- `src/game/app/pad-live-fight.dom.test.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/scenes/launch.ts`
- `src/game/app/arcade-versus-whole-match.dom.test.ts`
- `ideas/done/versus-whole-match-1228.md`
- `ideas/done/pause-at-any-moment-1228.md`

## Progress

- 2026-12-28: read the result code; ran real fights (1v1, 2v2, 3v3, two players) and compared the screens with sim events and HP.
- 2026-12-28: found Give up with two players always lost for Player 1; merged the pause and quick-press branch, which gives
  each player a button of their own, and kept that version instead of the label-only fix made here.
- 2026-12-28: fixed the match and round card damage totals (failing tests first: 1227 shown against 1012 lost).

## Outcome

Fixed: the card's DAMAGE DEALT / TAKEN summed `hitConfirmed` amounts, so it counted overkill and missed burns, block chip,
thorns and hazards. It now totals `damage` and `hazardHit` events, each capped at what the victim still had before it
(`HealthLedger` in `src/game/hud/round-result.ts`); hits and combo stay on `hitConfirmed`. Test:
`src/game/app/result-damage-real-fight.dom.test.ts` (all four fights failed before); cap and heal cases in
`src/game/hud/round-result.test.ts`.

Fixed: with two players, Give up is now "Player 1 gives up" and "Player 2 gives up". Test:
`src/game/app/arcade-versus-whole-match.dom.test.ts` (from the merged branch).

Remaining gap: trap drips and tithes, clashes and Apocalypse raise no `damage` event, so closing it needs `src/core`.
Measured on twelve 1v1 fights (24 totals): 15 exact, 8 short by up to 5% (worst 748 shown against 785 lost) and 1 over by
7 of 1625 (the measure is net health per tick).

True in the fights run: winner, round score, knockout, per-hero percent left, health left.

Not checked: time over, draw, online rollback, World Tour cards, and no real-browser look.
