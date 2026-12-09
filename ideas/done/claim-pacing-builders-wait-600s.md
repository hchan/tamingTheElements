---
status: done
added: 2026-12-01
sim: no
size: S
---

# Builders wait the full 600 s pacing cap in pool:check --claim and still get exit 19

## Problem

Three builders each waited the whole 600 s pacing cap in `pool:check --claim --wait` and still ended with exit 19 (claim not
recorded). Each wasted ten minutes and the claim still did not land, because pacing counts claims and a launch burst of builders competes with itself.

## Proposed fix

The coordinator records the claim at launch (it already knows the slug), and builders use `--no-wait` or skip the claim; pacing counts
launches rather than claims so a burst does not starve its own builders. Keep the lock for shared files and the sim slot.

## Test

A pacing test with three claim attempts inside the window expects the second and third not to wait the cap for a claim the coordinator already recorded; it fails today because each waits to the cap and returns 19.
