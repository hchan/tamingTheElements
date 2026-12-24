---
status: done
priority: high
class: process
added: 2026-12-23
---

# Run balance:compare and balance:record on the 4060 via the job server

Progress: tools/ci/balance-pc.ts, `balance:pc` script, test and docs committed; timing run below.

## Problem

Balance runs are the main Mac CPU load and never went to the PC.

## Proposed fix

`pnpm balance:pc -- <balance.ts args> [--record]` (tools/ci/balance-pc.ts): a unit-lane 'gate' job with a checkCommand running tools/sim/balance.ts with `--out .scratch/balance/report.json`, fetched to `.scratch/balance/<id>/report.json`. Committed HEAD only (dirty tree exit 90), PC only (exit 94, no Mac fallback). `--record` writes the baseline locally from the fetched `current` block; the PC never records. A 'gate' job cannot use the short lane (pc-job.ts), so there is no `--lane short`; the cap is the unit lane's 25 min. offload-routes.json is not flipped yet.

## Test

tests/repo/balance-pc.test.ts (command shape, baseline path mapping, dirty tree 90, PC down 94 with no submit, not-run 94, usage 2); fails without the module.

## Outcome

Timing, `--ruleset arcade --seeds 4` (2026-12-23, one run each, estimate not a benchmark): Mac `balance:compare` 184 s wall (rc 1, balance beyond tolerance at 4 seeds, as expected); `balance:pc` 289 s wall from submit to result, which includes queueing behind a busy unit lane (PC was "unit busy" at submit) and the report fetch. Ratio PC/Mac 1.57. So a one-off short run is not faster on the PC; the gain is moving the CPU load off the Mac (about 3 min of 1 core here, far more for full/2v2 runs). The two reports' `current` blocks (win rates, params, style summary) are byte-identical (JSON.stringify equal), so the PC run is deterministic against the Mac. Tests: tests/repo/balance-pc.test.ts. offload-routes.json not flipped. No `--lane short` (a gate job must use the unit lane, 25 min cap).
