---
status: done
added: 2026-12-17
priority: low
---

# resubmit-gate-print-verdict-in-tick

Goal: tools/ci/resubmit-gate.sh prints its verdict and progress lines into the coord tick output.

Why: the tick hides what the resubmit decided, so a stuck gate looks like silence.

Acceptance: a tick run shows one verdict line (resubmitted, skipped, failed with reason); test on the script output.

Outcome: done 2026-12-19, coord-tick prints the last resubmit verdict line; tests/repo/resubmit-gate-verdict.test.ts.
