---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Online may still say or show a predicted result after a rollback

## Goal

Online result cards count only confirmed ticks. Check three smaller places where a rolled-back prediction can still
reach the player, and fix the real ones: the crowd-control chips, the spoken result line of a round that ends on time
over, and a corrected hit that gets no damage number because it counts as already played. Measure the cost of the
confirmed count.

## Files

- `src/game/hud/result-count.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/hud/round-announcer.ts`
- `src/game/hud/round-view.ts`
- `src/game/net/play-once.ts`
- `src/game/fx/event-fx.ts`
- `src/game/app/online-rollback-truth.dom.test.ts`
