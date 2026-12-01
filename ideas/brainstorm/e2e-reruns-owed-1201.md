---
status: idea
added: 2026-12-01
---

# e2e reruns owed 2026-12-01 (one batched PC run)

## Problem

Each earlier run of these ended with exit 94 or 95, so there is no verdict. Each owes one PC run once the PC is free:

- `tests/e2e/headless-fixed-tick-shots.spec.ts -g "daze HALF then IMMUNE"` (branch a232ed0d)
- the wraith veiled Echo shot (`ideas/brainstorm/wraith-veiled-echo-shot.md`)
- `tests/e2e/parity/golden-paths.spec.ts` and `tests/e2e/training-panel.spec.ts`
- the noise backdrop spec and its four shots (branch a061d51)
- `tests/e2e/arcade-tag.spec.ts`

## Proposed fix

Batch all of them into ONE `pnpm e2e -- <specs>` invocation through the router (not one job each), after `pnpm pc:probe` shows the PC free. Record each spec's verdict and the `e2e ran on:` line.

## Test

One run, every listed spec has a pass or a recorded red.
