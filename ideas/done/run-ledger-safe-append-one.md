---
status: done
added: 2026-12-01
---

# One shared safe append for the run ledger

## Problem

Three builders each wrote a never-throwing wrapper around `appendRun`: `appendRunSafe` in nightly-case-a.ts, `mirrorRow` in pc-run-ledger.ts and a local `appendRunSafe` in nightly-e2e-ledger.ts. Two of them swallowed errors silently.

## Proposed fix

One exported `appendRunSafe(dir, row)` in tools/ci/run-ledger-safe.ts (a separate file so the dual-write tests can still mock `appendRun` through the module boundary) (defaults v 1, event end, machine mac; try/catch; one `run-ledger: append failed` stderr line). The call sites import it; the duplicates are deleted. Status files and exit codes are unchanged. The only visible change: the pc and e2e paths now also print the stderr line on failure.

## Test

tests/repo/run-ledger.test.ts: appendRunSafe swallows a throw and logs once. The dual-write tests pass unchanged.
