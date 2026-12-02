---
status: done
added: 2026-12-02
---

# Wire gateRedSha into nightly-e2e targetInput

## Problem

`chooseTarget` now accepts `gateRedSha` (nightly-target-last-green-when-red) but `targetInput` in tools/ci/nightly-e2e.ts never sets it, so a red gate still picks tip + precheck.

## Proposed fix

In `targetInput`, read `pc-gate-status.json` (already read in the fallback branch) and set `out.gateRedSha = st.sha` when `st.state === 'red'`, in both the ledger and the status-file paths. Print the target reason (already logged). Add a submit() test: gate red, green 9 h old -> no precheck call.

## Test

tests/repo/nightly-target.test.ts style submit test with a red pc-gate-status.json.
