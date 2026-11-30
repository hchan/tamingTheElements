---
status: done
shipped: coord:show prints a `== flake ==` block (3 lowest-pass-rate specs) from the flake ledger
added: 2026-11-28
---

# coord:show prints the top 3 flakiest specs from the flake ledger

Problem: the coordinator sees nightly reds in `coord:show` but not which specs are chronically flaky, so it re-runs or re-fixes the same specs each tick. The ledger in `tools/ci/flake-ledger.json` already has per-spec pass rates (`rollUp` in `tools/ci/flake-ledger.ts`) and nothing reads them there.

Proposed fix: `coord:show` adds a `== flake ==` block with the three specs of lowest pass rate (ties broken by run count), each as `spec  pass/runs  last-run date`. It prints `no flake data` when the ledger is empty, and never fails the tick.

Acceptance: a unit test on a fixture ledger with four specs prints exactly the three lowest in order; an empty ledger prints `no flake data` and exits 0; the output is under 5 lines.
