---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# A round cut short no longer leaves a TAG call, a refusal line, a stride or a stale chip behind, and only the ASSIST call is left

## Goal

In real 1v1 and 3v3 rounds under the real rules, end the round (knockout, time over, double knockout) while a Super, a
root, a stun, a status, a trap, a gem effect, a floor gem, an assist call, a tag, a bench heal, a dash, a held charge or a
held guard is running, and compare the next round's first seconds with a round that began cleanly: sim state, and what the
player sees and hears.

## Files

- `ideas/done/round-ends-mid-move-1228.md` (moves to `ideas/done/`)
- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/tag-view.ts`
- `src/game/hud/tag-view.test.ts`
- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-rounds.test.ts`
- `src/game/scenes/swap-feedback.ts`
- `src/game/scenes/arena-feeds.ts`
- `src/game/scenes/round-end.dom.test.ts` (new)
- `src/game/scenes/round-end-testkit.ts` (new)
- `src/game/scenes/fake-arena-phaser.ts` (new: the fake scene, moved out of the test below)
- `src/game/scenes/every-move-draws.dom.test.ts`

## Progress

- 2026-12-28: filed.
- 2026-12-28: kit built (real Arena and HUD under a fake Phaser, shared with `every-move-draws`); the TAG! call of the
  last round showed under the next round's banner after time over.
- 2026-12-28: three more faults found and fixed (stride on the spot, old refusal line, chip with no pop-in); one left for
  the owner of `src/game/fx/**`.

## Outcome

Fixed, each with a test that fails on the old source:

- Time over just after a tag: TAG! stayed up under the ROUND banner (`src/game/hud/tag-view.test.ts`).
- A hero left near its mark walked on the spot for about a quarter second (`src/game/views/pose-layer-rounds.test.ts`).
- Time over just after a refused tag: "Swap ready in 2.2s" stayed into the next round, where the swap was ready
  (`src/game/scenes/round-end.dom.test.ts`, "a tag has just been refused").
- After a knockout, the knocked-out side's first status chip of the next round appeared without its pop-in
  (`src/game/scenes/round-end.dom.test.ts`, "a dash, and the player is knocked out"). Small.

Not fixed (off limits here): the ASSIST call of the last round is drawn again after FIGHT! (pinned with `it.fails` in
`round-end.dom.test.ts`). `src/game/fx/event-fx.ts:156` resets `this.hyper` on `roundStarted` but leaves the call's banner
up, its clock held while the round banners show; fix: there, also call `this.sink.cancelBanner?.()`.

No sim fault found: what differs in the sim state is past timestamps, the hazard counter and the gem draw (a team draws
each power once a match, on purpose).

Unproven: no browser run and no real-game screenshot (the fake Phaser stands in for it); the combo counter was not
reached; a stun or a damage status has no case of its own in the permanent test (they were only compared in a temporary
exploration across eight heroes and all four round ends, deleted before this commit).
