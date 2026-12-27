---
status: idea
added: 2026-12-27
priority: medium
---

# Small Online and menu faults: a pick screen that can hang, lost keyboard focus, unread messages

## Problem

Found in the 2026-12-27 audit of old branches and the Online link check. Each is something a player can meet:

1. If one player's link dies on the pick screen without the relay noticing, the other waits on "Waiting for your opponent to choose..." with only Cancel as a way out.
2. Keyboard focus is lost when "Show open games" removes itself.
3. The results banner may not be read out by a screen reader.
4. The replay list does not skip malformed records.
5. A second "forget guest" message is not read out again.
6. The health colour is not clamped for values outside 0 to 1.
7. Play-once pruning may drop a mark that is still needed.

## Files

`src/game/app/online-*.ts`, `src/ui/`, `src/game/platform/storage/`, `src/game/net/play-once.ts`, `src/game/hud/` health colour.

## Test

One failing-first unit or DOM test for each fault that is real.

## Acceptance

Each item is fixed with a test that fails without the fix, or closed with the reason it is not real.
