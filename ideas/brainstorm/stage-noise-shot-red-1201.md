---
status: idea
added: 2026-12-01
---

# stage-noise-shot red: noise.made is false on all four stages

## Problem

`tests/e2e/stage-noise-shot.spec.ts:40` (`expect(t?.noise.made).toBe(true)`) fails for fire, water, earth and air, on both attempts in two separate PC runs (jobs 20261201-214751-short-9d2ba9 and 20261201-215952-short-4ec1c1, `e2e ran on: PC ... -> exit 1`). Received false, expected true. The stage kind poll before it passed. Genuine red, not flaky. Traces: `~/tte-offload/jobs/<job>/out/test-results/stage-noise-shot-*/trace.zip`.

## Proposed fix

Check whether the noise layer (`src/game/fx/stage-noise.ts`) is built on main or only on branch a061d51 (unmerged); merge it or make the spec skip until it lands.

## Test

The four stage-noise-shot tests pass through the router.
