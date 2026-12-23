---
title: Rotate the victory-still fights by UTC day (full on TTE_E2E_VICTORY_STILL_FULL=1)
status: in-progress
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

tests/e2e/victory-still.spec.ts is the longest remaining spec in tools/ci/e2e-durations.json (239 s). Run a UTC-day quarter of the per-hero fights by default,
all of them with TTE_E2E_VICTORY_STILL_FULL=1; the regression pins (nykra KO, hyalia results fit) run every day.
