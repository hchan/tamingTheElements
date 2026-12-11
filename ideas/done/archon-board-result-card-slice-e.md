---
status: done
added: 2026-12-11
sim: no (pure app model) | size: S
priority: medium
---

# Archon board, slice E: result card model (pure part)

Slice E of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `src/game/app/board-result-card.ts` (`boardResultCard(event, outcome)`: winner, loser, stage label or Nexus Void, hp left, headline and the `boardLine` announcer line; a draw at the round cap has no winner) and `board-result-card.test.ts` (attacker wins, defender wins, tie, Nexus Void, labels match board-lines and carry no banned words). No sim change.

Stays open: scene wiring of the card, the split flash and the e2e move-to-fight round trip.
