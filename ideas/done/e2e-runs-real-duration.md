---
status: done
added: 2026-12-02
---

# e2e:runs shows the real run duration, not collect minus start

## Problem

`pnpm e2e:runs` computed duration as `finishedAt - startedAt`, but `finishedAt` is the 02:00 collect time, so every nightly showed about 3:00 even when Playwright took 1:53.

## Proposed fix

Use the history row's recorded `durationMs`. Show it as h:mm. Rows without it fall back to collect minus start, marked with a `~` prefix.

## Test

tests/repo/e2e-runs.test.ts: 23:00 start, 02:00 collect, 6,780,000 ms shows 1:53, not 3:00; a row without durationMs shows `~3:00`.
