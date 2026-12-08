---
status: done
added: 2026-12-02
---

# Training panel Ghost row picks a saved replay

## Problem

The Training panel's Ghost row only followed the newest replay (P1 or P2); a player could not choose which saved replay the dummy replays.

## Proposed fix

New "Ghost replay" row in the Training panel (model `ghostReplays` / `ghostReplayId`, actions `cycleGhostReplay` / `setGhostReplays`), fed by `listGhostChoices`; training.ts builds the dummy's agent with `pickGhostAgent`. Disabled with the "Play a match first" note when nothing is saved, so the dummy just stands. A real button, so Tab and Enter work like the other rows.

## Test

Model unit tests, panel dom test, and a training page dom test (choosing a replay changes the dummy's commands; empty list keeps the standing dummy).
