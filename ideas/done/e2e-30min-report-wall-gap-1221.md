---
status: done
priority: high
added: 2026-12-21
---

# e2e report shows the wall gap and slot use

## Problem

Nobody could see from report.md why a full run took 2296 s against 7106 s of summed test time; the gap was re-derived by hand.

## Proposed fix

`tools/ci/e2e-wall-gap.ts` (pure): wall, summed attempt time, slot utilisation, seconds with 4/3/2/1 slots busy, tail alone and its file, retry attempts and seconds, timedOut count. The reporter appends a "Wall gap" section to report.md.

## Test

`tests/repo/e2e-wall-gap.test.ts` (inline fixture: histogram, tail, retries, timedOut; JSON reader; empty run).

## Outcome

Done. On raw-20261221-140400-full-6e4f73: wall 2295.6 s, sum 7106.3 s, 4 slots, 77% utilised; busy seconds 4: 1295.9, 3: 380.4, 2: 172.4, 1: 436.8; alone at the tail 211.5 s (online-result.spec.ts); 22 retry attempts (1309.2 s); 18 timedOut attempts.
