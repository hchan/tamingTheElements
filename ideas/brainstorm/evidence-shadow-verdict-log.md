---
status: idea
added: 2026-12-02
---

# Evidence shadow verdict: durable log and report (slice 5h data gap)

## Problem

Slice 5h of `rearch-evidence-and-single-pusher` makes the evidence verdict binding only after a few nights of shadow lines show no false refusals. `shadowEvidenceLine` (tools/ci/pusher.ts) only returns a string that `pushLocked` hands to `d.out` (console). Nothing durable exists, so there is no data to decide on (none found in `~/Library/Logs/dev.tte.*.log` or `tte-gate/`).

## Proposed fix

- pusher.ts: whenever the shadow line is computed, append one JSON row `{at, sha, tree, verdict, reasons, bound}` to `evidence-shadow.jsonl` beside `evidencePath`. The append is wrapped in try/catch and never changes the push outcome.
- New `tools/ci/evidence-shadow-report.ts` (pure function plus a `tsx` CLI): one line per row and a summary; `no shadow rows yet` when the file is missing.

## Test

Extend tests/repo/pusher-shadow-evidence.test.ts (rows for allow and refuse; unwritable directory does not change the push) and add tests/repo/evidence-shadow-report.test.ts.
