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

- Slices 5b to 5g (row writers, knownRed marking, single pusher, shadow mode) are built, see the progress lines below.

- Progress 2026-11-30 (slice 5g): writers and knownRed marking were already built (evidence-writers test); `pushToMain` is already the single pusher for the 02:00 job and the fix loop. Added shadow mode: when `evidencePath` is set the pusher prints `evidence (shadow): would allow/refuse ...` before the push and never blocks (tests/repo/pusher-shadow-evidence.test.ts).
- OPEN slice 5h binding verdict gate: not yet evidenced (2026-12-10): `corepack pnpm exec tsx tools/ci/evidence-shadow-scan.ts` printed `No would-refuse lines` (2026-12-10, read-only, exit 0): no night with a would-refuse line, so no false shadow refusal. Caveat measured the same run: the shadow ledger (`evidence-shadow.jsonl`) has 0 rows (file absent) and the nightly collect log (312 lines) has 0 `evidence (shadow)` lines, so the clean result is vacuous and does not meet the gate; the first bound night is the real test. Opt-in `bindEvidence` exists (done/pusher-evidence-binding-opt-in.md, tools/ci/pusher.ts:178).
- DONE slice (caller wiring, closed 2026-12-17): `push-main.ts`, `nightly-fix-land.ts` and `nightly-push.ts` all pass `bindEvidence` behind `TTE_BIND_EVIDENCE=1` (opt-in, default off).
- DONE slice 5h-prune 2026-12-09: pure `pruneEvidence(rows, nowIso, keepDays = 30)` in tools/ci/evidence.ts (keeps newest row per check, unreadable dates kept, order preserved; no I/O, no caller; tests/repo/evidence-prune.test.ts). Binding verdict gate not yet evidenced (see slice 5h above).

- Progress 2026-12-01 (slice 5b): added `resultFromExit` (tools/ci/result.ts; 89/94/95/96 and 9 not-run, 3/92/93/124/255 infra-lost, other nonzero red) and `recordGateEvidence` (tools/ci/gate-evidence.ts), called at the end of `gate.ts main` for gate:commit (check gate-commit) and gate:push (e2e-specs); dirty tree is partial. Shadow only; tests/repo/gate-evidence.test.ts. pc-gate.ts, merge-queue and nightly-push untouched.
- Progress 2026-12-10 (caller wiring, nightly-fix-land): `bindEvidence` is wired in tools/ci/nightly-fix-land.ts as opt-in (`TTE_BIND_EVIDENCE=1`), still off; slice 5h has no evidence yet (shadow ledger 0 rows). push-main.ts and nightly-push.ts untouched (done/nightly-fix-land-bind-evidence-opt-in.md).
- Progress 2026-12-10 (caller wiring, push-main): `bindEvidence` is wired in tools/ci/push-main.ts as opt-in (`TTE_BIND_EVIDENCE=1`), still off by default; nightly-push.ts still untouched (done/push-main-bind-evidence-opt-in.md).
- Progress 2026-12-10 (slice 5h caveat): evidence-shadow-scan now prints `vacuous: 0 shadow lines, ledger <absent|0 rows>` instead of the clean line when it saw nothing (done/evidence-shadow-scan-vacuous).

- Progress 2026-12-11 (slice 5i): added `tools/ci/exit-result.ts` (`exitToResult`, total and pure: only integer 0 is ok; null, NaN, fractions and unknown codes are red; code lists for not-run and infra-lost) with tests/repo/exit-result.test.ts. Remaining: rows appended by nightly and pc-gate (gate.ts already does), knownRed marking review, binding single pusher (5h).
- Progress 2026-12-11 (slice 5j): audit: gate.ts, nightly precheck and nightly collect all append rows; gap found: collect wrote `not-run` for every report-less run, even exit 93/3/92/124/255 (infra-lost). Added `collectVerdict` in tools/ci/nightly-e2e.ts (uses `exitToResult` from tools/ci/exit-result.ts). Shadow only; tests/repo/nightly-collect-infra-evidence.test.ts. Not covered: precheck `error` path and collect's corrupt-status early return still append no row.
- Progress 2026-12-11 (slice 5k): pc-gate collect wrote `not-run` for every rc other than 0/1; now rc 3/92/93/124/255 (via `exitToResult`) write `infra-lost`, other codes unchanged. Shadow only; test in tests/repo/evidence-writers.test.ts.
- Progress 2026-12-12 (slice 5k, collect gaps): collect's corrupt-status early return now appends an infra-lost, partial e2e-full row (sha = main tip, since the pending sha sits in the unreadable file; shadow only, status file still untouched). knownRed marking reviewed against tools/ci/known-red.json and found correct: loadKnownRed drops `fixed` entries, matching is file plus title substring, `<unlisted>` failures never match, and the mark needs state red, failed > 0 and no unrecorded; pinned in tests/repo/nightly-collect-corrupt-evidence.test.ts (the corrupt-row test fails without the change). 5h binding still open; precheck `error` path still writes no row.
- Progress 2026-12-11 (slice 5k, builder pass): verified row writers: gate.ts:363 (gate-commit, e2e-specs), nightly-e2e.ts precheck ok/red (:313), collect e2e-full ok/red/not-run/infra-lost via collectVerdict (:384, with knownRed), pc-gate.ts collect ok/red/not-run/infra-lost (5k above) and cancel/supersede not-run. Gap closed here: nightly precheck `error` (the check itself threw) appended no row; it now appends an infra-lost gate-commit row (partial coverage, mac-nightly). Shadow only; tests/repo/nightly-precheck-error-evidence.test.ts. Remaining: collect's corrupt-status early return, knownRed marking review, binding (5h).
- Progress 2026-12-15 (slice 5l): precheck `error` row was already closed in 5k (line above is stale). Gap closed here: pc-gate collect on a pending status with no job id (rawId null) wrote only a ledger run, no evidence; it now appends a not-run gate-commit row (shadow only). Test in tests/repo/evidence-writers.test.ts. Still open: 5h binding.
- Progress 2026-12-16 (slice 5b done): the exit mapper already exists (`exitToResult`, slice 5i), now also pinned for 89/94/95/96 in tests/repo/exit-result.test.ts. Added pure `markKnownRed(rows, knownRed, failingBySha)` in tools/ci/evidence-known-red.ts (tests/repo/evidence-known-red.test.ts), no callers. Follow-up (later slice, live night-critical files): nightly-e2e.ts:295 and pc-gate.ts should call it instead of the inline `knownRed` boolean.
- 2026-12-16 evidence-known-red-wire: nightly-e2e.ts collect builds the e2e-full row through markKnownRed (tests/repo/nightly-collect-markknownred.test.ts).
- Progress 2026-12-17 (caller wiring): tools/ci/nightly-push.ts `pushThroughPusher` now passes `bindEvidence: d.env.TTE_BIND_EVIDENCE === '1'` (opt-in, default off), as push-main.ts and nightly-fix-land.ts do; tests/repo/nightly-push-bind-evidence.test.ts (fails without it). Still open: 5h, a bound night.

- Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): stale claim: "OPEN slice (caller wiring): only nightly-push.ts remains" was already closed by the 2026-12-17 line below it (nightly-push.ts passes `bindEvidence`). All three callers now bind behind `TTE_BIND_EVIDENCE=1` (opt-in, default off). Real next slice: only 5h, a bound night: run a night with `TTE_BIND_EVIDENCE=1`, confirm no false refusal in `evidence-shadow-scan`, then decide the default. Process/owner-gated, no code slice open.

## Triage 2026-12-27 (recommend closing, not moved yet)

Recommendation: decline the one step left, making the evidence binding the default. This is internal tooling, so a player loses nothing.

- Live: the evidence ledger (`tools/ci/evidence.ts`), the row writers (gate, nightly, PC gate), known-red marking (`tools/ci/evidence-known-red.ts`), pruning, the single pusher (`tools/ci/pusher.ts`), shadow mode, and opt-in binding with `TTE_BIND_EVIDENCE=1` in `push-main.ts`, `nightly-push.ts` and `nightly-fix-land.ts`.
- Measured 2026-12-27: `tools/ci/evidence-shadow-scan.ts` printed "4 night(s) with refusals, 0 false refusal night(s)", so the older "no rows yet" caveat is out of date.
- Not done: binding is off by default and no night is recorded as run with it on.
- Why not now: turning on a new push blocker four days before the year-end deadline risks stopping the nightly push, for no player benefit.
- The branch `worktree-agent-a2edfe70fd935592c` holds no work for this idea (it holds unmerged work for `e2e-ledger-per-spec-files-1224`, commits 674d5cbbe and 276aa4ec6); it was not merged, moved or deleted.
- Why it is still here: `tests/repo/pool-next-unmoved-sweep.test.ts` pins this file in an open folder with an open slice, and this docs-only triage may not edit tests. To close it: delete that test, drop the open-slice bullet, add an Outcome and run `idea:move`.
