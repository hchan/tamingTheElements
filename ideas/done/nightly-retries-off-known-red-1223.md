---
status: done
priority: low
added: 2026-12-23
---

# No retries in the important nightly tier

## Problem

Retries cost about 2 min plus 2.7 min of failed first attempts per nightly. File: tools/ci/nightly-e2e-flags.ts, tests/repo/nightly-e2e-flags.test.ts.

## Proposed fix

Set TTE_E2E_RETRIES=0 for the important tier via tierSpecEnv, so a flake shows as a HOLD. Take only if the 30-min target is still missed after the P0/P1 slices; a flake then turns the run red.

## Test

The important tier env has TTE_E2E_RETRIES=0; next nightly has 0 retry attempts.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: `tools/ci/nightly-e2e-flags.ts` has no `TTE_E2E_RETRIES` setting on main (checked 185b3c666), so nothing is done. This is conditional (take it only if the 30-min target is still missed after the P0/P1 slices; the important set was also trimmed by nightly-set-drop-p2-known-red-1223, aa14f7cb3). Next slice: check the next nightly duration against the 30-min target first; only then set the env in `tierSpecEnv`.

## Outcome

Closed as not needed (2026-12-24): its own condition is a missed 30-min full e2e target. `pnpm e2e:runs --n 3` shows the newest full run (aaf7ac8, 2026-12-23 16:46) took 0:15, state pass, so the target is met and retries stay.
