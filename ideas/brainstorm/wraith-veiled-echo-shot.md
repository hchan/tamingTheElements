---
status: idea
added: 2026-11-30
---

# Wraith veiled Echo: real-game screenshot run

Work package for the owed screenshot in [wraith-shimmer-screenshot](../done/wraith-shimmer-screenshot.md) (not edited here). Run `tests/e2e/status-fx.spec.ts -g "veiled Echo"` through the router, read `echo-veiled-a`, `echo-veiled-b`, `echo-unveiled`, and record whether the veil reads clearly.

## Run 2026-11-30 (wraith-veiled-echo-shot): not verified

`corepack pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"` queued behind other short jobs for 2700 s, then `PC busy: lock wait timed out`, job end rc=95. No results.json and no screenshots, so whether the veil reads clearly is still unknown.
`e2e ran on: PC (job 20261130-105838-short-0d560a, short lane) -> exit 0` (the router wrapper printed exit 0 but the job itself was rc=95 with "no results.json"). No Mac fallback by rule. Rerun when `pnpm pc:probe` shows the short lane idle (it showed load 34.7, all lanes busy). Idea stays in brainstorm.

- OPEN slice: rerun the veiled Echo screenshot through the router when the short lane is idle and record whether the veil reads clearly.
