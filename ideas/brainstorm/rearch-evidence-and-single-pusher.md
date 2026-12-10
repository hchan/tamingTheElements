---
status: idea
added: 2026-11-30
priority: medium
---

# Evidence ledger and single pusher (re-architecture slice 5)

Slice 5a added `tools/ci/evidence.ts` (append-only JSONL ledger at `<git common dir>/tte-gate/evidence.jsonl`, pure `pushable`/`explain`/`explainPush`) and `tools/ci/result.ts` (typed `Result`), in shadow mode with no callers.

Next slices (each owned by the builder of the file touched):
- Have `gate.ts`, the nightly collect and `pc-gate.ts` append rows (sha, tree, check, verdict, coverage, ranOn, logRef); a mapper from existing exit codes (89/94/95/96, infra-lost) to `Result`.
- Mark `knownRed` on e2e-full rows from `tools/ci/known-red.json` at collect time.
- Make one pusher (02:00 job and 05:00 fix loop both call it) that pushes only when `pushable(...)` and prints `explainPush` otherwise.
- [x] Decide ledger pruning: done, `pruneEvidenceFile` runs after each gate row (evidence-ledger-prune-wired).

- OPEN slice: slice 5b onward (callers appending rows, knownRed marking, single pusher) is not built; the merge shipped only the 5a ledger module.

- Progress 2026-11-30 (slice 5g): writers and knownRed marking were already built (evidence-writers test); `pushToMain` is already the single pusher for the 02:00 job and the fix loop. Added shadow mode: when `evidencePath` is set the pusher prints `evidence (shadow): would allow/refuse ...` before the push and never blocks (tests/repo/pusher-shadow-evidence.test.ts).
- OPEN slice 5h: make the shadow verdict binding (refuse a push when `explainPush` is non-empty) after a few nights of shadow lines show no false refusals; then decide ledger pruning.
- DONE slice 5h-prune 2026-12-09: pure `pruneEvidence(rows, nowIso, keepDays = 30)` in tools/ci/evidence.ts (keeps newest row per check, unreadable dates kept, order preserved; no I/O, no caller; tests/repo/evidence-prune.test.ts). Binding verdict still OPEN.

- Progress 2026-12-01 (slice 5b): added `resultFromExit` (tools/ci/result.ts; 89/94/95/96 and 9 not-run, 3/92/93/124/255 infra-lost, other nonzero red) and `recordGateEvidence` (tools/ci/gate-evidence.ts), called at the end of `gate.ts main` for gate:commit (check gate-commit) and gate:push (e2e-specs); dirty tree is partial. Shadow only; tests/repo/gate-evidence.test.ts. pc-gate.ts, merge-queue and nightly-push untouched.
