---
status: idea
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
