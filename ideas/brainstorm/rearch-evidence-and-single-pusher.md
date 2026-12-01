---
status: idea
added: 2026-11-30
---

# Evidence ledger and single pusher (re-architecture slice 5)

Slice 5a added `tools/ci/evidence.ts` (append-only JSONL ledger at `<git common dir>/tte-gate/evidence.jsonl`, pure `pushable`/`explain`/`explainPush`) and `tools/ci/result.ts` (typed `Result`), in shadow mode with no callers.

Next slices (each owned by the builder of the file touched):
- Have `gate.ts`, the nightly collect and `pc-gate.ts` append rows (sha, tree, check, verdict, coverage, ranOn, logRef); a mapper from existing exit codes (89/94/95/96, infra-lost) to `Result`.
- Mark `knownRed` on e2e-full rows from `tools/ci/known-red.json` at collect time.
- Make one pusher (02:00 job and 05:00 fix loop both call it) that pushes only when `pushable(...)` and prints `explainPush` otherwise.
- Decide ledger pruning (rows are small; none needed yet).

- OPEN slice: slice 5b onward (callers appending rows, knownRed marking, single pusher) is not built; the merge shipped only the 5a ledger module.
