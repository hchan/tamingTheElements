---
status: done
priority: medium
added: 2026-12-12
sim: no
size: S
---

# hard-spread-report-tool

Goal: hard-ai-spread step 2 prep: a tool that reads two or more `run-match.ts --tournament --json` outputs (one per seed set) and prints per-hero win rate per set and average, the sd/min/max per set and averaged, and over-played (above 65 on every set) / under-played (below 35 on every set) lists, so the hand-built tables in ideas/brainstorm/hard-ai-spread.md are reproducible after the level-5 AI pass.

Files: tools/sim/hard-spread.ts (new), tools/sim/hard-spread.test.ts (new)

Test: unit test on two small fixture JSON objects (sd, min, max, over/under lists, per-set agreement); no sim run in the test.

Acceptance: running it on two saved tournament files reproduces the format of the hard-ai-spread tables; gate:fast green; no src/core edits.
