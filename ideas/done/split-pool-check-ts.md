---
status: done
added: 2026-12-08
sim: no
size: M
priority: medium
---

# Split tools/ci/pool-check.ts (661 lines)

Measured 2026-12-08: second largest non-test tool file. Same approach as split-pc-gate-ts: pure verdict logic (pacingVerdict and friends) separate from claim-file I/O.

## Test

The existing pool-check tests in tests/repo pass untouched; file-size test stays green.

## Remaining (2026-12-10 closeout)

Partly shipped: `pool-check-next.ts` (439 lines, see done/split-pool-check-next.md), `pool-check-deps.ts`, `pool-check-running-gate.ts` and `pool-check-sim.ts` exist. Open: `tools/ci/pool-check.ts` is still 696 lines; pacingVerdict and claim-file I/O are not yet separated.

## Triage 2026-12-10 (ideas-triage-close-14)

Re-measured: tools/ci/pool-check.ts is 696 lines, unchanged since the closeout above. Frozen file family (pool-check*): this idea stays open until the freeze lifts; no code touched here.

## Done 2026-12-14 (split-pool-check-ts)

pacingVerdict already lived in `pool-pacing.ts`. Split the rest: `tools/ci/pool-lock-verdict.ts` (pure lock verdicts, file overlap, sim-path classification) and `tools/ci/pool-claim-store.ts` (claim-file read, write, release). `pool-check.ts` 721 -> 561 lines and re-exports every moved symbol, so importers and exit codes are unchanged. Seam test: `tests/repo/pool-claim-split.test.ts`.
