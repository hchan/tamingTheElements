---
status: idea
added: 2026-12-02
---

# Gust label drawn over the foe's head

## Problem

The art director saw the "GUST 1s" hazard label drawn over the foe's head in the air arena. The label sits at a fixed height in the gust lane, so a fighter standing in the lane is covered by it.

## Proposed fix

Lift the label above the highest fighter head box when a fighter is in the lane (pure render change in `src/game/fx/hazard-view.ts`, via a small pure placement helper). No change to `src/core`.

## Test

A vitest unit test on the placement helper (fails on the old fixed placement), plus a real-game screenshot of the air arena through the e2e router.
