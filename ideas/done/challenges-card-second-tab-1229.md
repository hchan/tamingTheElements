---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# The Challenges card follows what a second tab wrote

## Goal

A Challenges card left open while a second tab climbs keeps saying "Rung 1 of 20", and Ladder there starts the rung-7 fight. The
Survival best and the Daily Challenge best on the card stay stale too.

## Outcome

The card's lines are rewritten in place when another tab writes one of the three records; focus and the result row stay.
Test: `src/game/app/challenges-two-tabs-1229.dom.test.ts` (fails on the old code). No browser run.
