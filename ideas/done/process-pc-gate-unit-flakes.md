---
status: done
added: 2026-12-11
priority: high
sim: no
---

# PC gate unit `test` stage reds: which specs failed (5 of the last 10 submits)

Source: `tte-gate/pc-runs.jsonl` (run ledger) and each run's `pc-gate/<runId>/out/output.log` under the git common dir. All five reds are
stage `test`, all other stages (lint, typecheck, depcruise, dom, legacy, build, size) passed. Each red had exactly one failing test.

| sha | run id | failing spec : test | error line |
|---|---|---|---|
| aca472f46 | 20261211-042758-unit-8cbae4 | `src/testing/net/ws-int/conformance-ws.int.test.ts` : relay:conformance runner > passes the whole suite over real sockets | `AssertionError: expected 2 to be +0` at `:48` (`j.report.failed`) |
| b18d20786 | 20261211-140412-unit-4a43f7 | same conformance test (also red) | `expected 1 to be +0` |
| b18d20786 | same run | `tests/repo/ideas-queue.test.ts` : ideas/ > done/process-nightly-stale-push-target.md has a status that matches its folder | `has status: idea ... allowed in done/: done` |
| aae17e172 | 20261211-142144-unit-ce1c5e | same conformance test | `expected 1 to be +0` at `:48` |
| e300a7ab2 | 20261211-150055-unit-e38806 | `tests/repo/e2e-idea-paths.test.ts` : every ideas/<folder>/<slug>.md path cited in tests/e2e exists | missing `tests/e2e/board-demo-shot.spec.ts: ideas/brainstorm/board-layer-phaser-scene.md` |
| 00fd2d0c9 (1st run) | 20261211-170417-unit-6bd4e6 | `tests/lint/core-bans.test.ts` : core purity lint bans > flags every banned item in bad.core.ts | `Error: Test timed out in 60000ms` at `:96`; the whole file took 128704 ms in that run |

The rerun of 00fd2d0c9 (20261211-173805-unit-be63ca) was green with no code change, so that red was load, not content.

## Grouped

1. **conformance-ws (3 of 5 reds, aca472f46, b18d20786, aae17e172)**: already recorded and fixed, not duplicated here.
   [ws-conformance-load-red](ws-conformance-load-red.md) (wait length) and [ws-conformance-load-red-2](ws-conformance-load-red-2.md)
   (cause: two sockets' frames reach the server out of send order when the worker is starved; fix `afterSend`, commit 862f1c4a8, 2026-12-11 07:52
   local, with a deterministic lag test at `conformance-ws.int.test.ts:13-14,32-35`). All three reds ran before that commit; none of the later
   runs (e300a7ab2, 00fd2d0c9) failed it. Action: none, watch the next 10 submits; reopen only if it fails again with a failing case id printed
   (the assertion at `:47` now prints them).
2. **core-bans timeout (1 red, 00fd2d0c9)**: new, load-dependent. Not in `tools/ci/known-red.json` and no idea names it.
3. **ideas-queue (1 red, b18d20786) and e2e-idea-paths (1 red, e300a7ab2)**: content races between an idea move and its checks, not flakes.
   Each merged commit was internally inconsistent (a file moved to `done/` still `status: idea`; a spec cites an idea path that was moved or
   renamed). Fixed by the next sha. Not repeats of each other, but one cause family: a merge that moves or renames an idea without re-running
   the two repo checks. Possibly covered by the merge-queue precheck ideas (see `ideas/done/chain-merge-precheck-idea-slug.md`); check before filing.

## Cause for the one spec failing 2+ times

`conformance-ws.int.test.ts` failed 3 times: send order across two sockets under a starved worker (see the done idea; `localDeps` `afterSend` at
`:41-55`). Resolved; no new proposal.

## Likely cause for the load-dependent single (core-bans)

`tests/lint/core-bans.test.ts` pins `}, 60_000)` on four tests (`:102,106,116,133`), while `vitest.config.ts:23-26` sets `TEST_TIMEOUT_MS = 240_000`
with a comment that loaded runs stretch 10x past the old 60 s. The explicit 60 s overrides the global. The test builds a module-level `ESLint`
(`:7-11`) and the first `lintFiles` pays the full flat-config and type-aware parse cost; under the 1927-file run the file took 128 s, so 60 s is
exceeded when the first lint lands on a busy worker. Cause class: load plus a timeout that is lower than the repo's global.

## S-size fix proposals (one per spec)

1. **core-bans**: delete the four `60_000` overrides (`tests/lint/core-bans.test.ts:102,106,116,133`) so the 240 s global applies. Test that fails without the
   fix: add to an existing repo test (for example next to `tests/repo/wait-until.test.ts` style guards) a guard that no `tests/**/*.test.ts` passes a
   per-test timeout below `TEST_TIMEOUT_MS`, exported from `vitest.config.ts` or a shared constant; it fails on the two current overrides. Check
   other files for the same pattern first (`git grep -nE '\}, [0-9_]+\)' tests src`) and list any that need the same change.
2. **conformance-ws**: none (done). Optional S: print the failing case ids in the gate log summary so a future red names the case.
3. **ideas-queue / e2e-idea-paths**: S proposal, only if not already covered: `merge:queue` precheck runs `tests/repo/ideas-queue.test.ts` and
   `tests/repo/e2e-idea-paths.test.ts` when the diff touches `ideas/` or `tests/e2e/`; test: a fixture diff moving an idea to `done/` without
   `status: done` makes the precheck exit non-zero.

Files: `tests/lint/core-bans.test.ts`, `vitest.config.ts`, `tools/ci/merge-queue*` (precheck), `tests/repo/ideas-queue.test.ts`.

## Progress

- 2026-12-11: core-bans item done. Deleted the four `60_000` overrides in `tests/lint/core-bans.test.ts`; added guard `tests/repo/no-low-test-timeouts.test.ts` (failed on the old code listing the four core-bans lines). 42 other files already carry lower per-test timeouts and are listed in the guard's `LEGACY` set (shrink-only follow-up).
- 2026-12-11: shrank the `LEGACY` set in `tests/repo/no-low-test-timeouts.test.ts` by 13 (42 to 29): deleted the sub-global overrides in 10 non-core files (4 flow dom tests, view-jump, ai-hard-stalemate-edge-dither, arcade-stale-seeds, overlap-stalemate, disk-guard-tier6, pool-disk) and in gpu-jobs-cli; the guard now ignores `{ timeout }` on `poll`/`waitFor*` helpers (fixes e2e-raw-waits, main.dom false positives). Remaining: src/core entry and tests/repo files.
- 2026-12-11: push-slot-linux-test: `tests/repo/push-slot.test.ts` now pins `TTE_PLATFORM=darwin` in beforeEach (restored in afterEach); `appendRun` is Mac-only, so on the Linux PC runs.jsonl was never written (2 failures, ENOENT). 17 pass with and without `TTE_PLATFORM=linux` exported.
- 2026-12-11: shrank the `LEGACY` set again (30 to 8, low-timeout-legacy-shrink-2): deleted the sub-global overrides in 22 more files (scripted-ai index, coord-state-lease, cpu-slot-settles, disk-guard x5, long-gate-verdict, pool-check/pool-claim/pool-next x7, scout-already-done-check, smoke-budget, tracked-write-guard, tte-run, run-ledger); all pass. Left listed: browser-slot, gpu-client-review, pc-remote-upload-timeout (about a timeout), portrait-body-plans-py, portrait-mesh-py, pre-push-hook, tick-lock, rm-merged-worktrees-live (not tried).
- 2026-12-11: ledger-tests-platform-pin: `nightly-e2e-ledger` and `nightly-e2e-run-ledger` now pin `TTE_PLATFORM=darwin` (restored after) instead of redefining `process.platform`, which an exported TTE_PLATFORM=linux overrode (15 failures); `gate-summary` default-platform expectation honours TTE_PLATFORM. 34 ledger-related files pass with TTE_PLATFORM=linux and unset.
- 2026-12-11 status check (numbers from commands run this day): `grep -c 60_000 tests/lint/core-bans.test.ts` = 0, so proposal 1 is done; `tests/repo/no-low-test-timeouts.test.ts` exists and passes with `tests/lint/core-bans.test.ts` (25 tests). `LEGACY` lists 8 files and the list is not stale: each of the 8 still holds one sub-global override (counted with the guard's own pattern); 12 test files in tests/ and src/ match that pattern in all, the other 4 are poll/waitFor helpers or timeouts at or above the global. The raw `git grep -nE '\}, [0-9_]+\)' tests src` gives 220 lines, almost all `foo({..}, 10)` call arguments, so it is not a usable count; the guard is. Remaining on proposal 1: the 8 listed files (shrink-only, 3 are timeout-about tests that may stay).
- Proposal 2 (conformance-ws): watch only; no failure since 862f1c4a8. Optional gate-log case-id summary not done.
- Proposal 3: the ideas-queue half is covered: `tools/ci/mq-ideas-check-pure.ts` (`IDEAS_TESTS`, used by `mq-add`) runs `ideas-queue` and `ideas-links` for idea-only branches, and `RATCHET_TESTS_BY_PATH` in `tools/ci/merge-queue-pure.ts:189` maps `ideas/` to both (see `ideas/done/chain-merge-precheck-idea-slug.md`, which is about slug refusals, not this). NOT covered: `tests/repo/e2e-idea-paths.test.ts` is in neither map (`ideas/` and `tests/e2e/` rows list other tests), so a rename of an idea cited by a spec still passes the precheck. Fix needs an edit to `tools/ci/merge-queue-pure.ts` (frozen); left open until the freeze lifts. Idea stays in brainstorm.
- 2026-12-11: proposal 1 closed as [core-bans-timeout-override](core-bans-timeout-override.md); builder run found the code and guard already on main, only the done file was missing.
- 2026-12-11: dropped the 30000 override in pre-push-hook.test.ts and the 90000 override in rm-merged-worktrees-live.test.ts; both off LEGACY (8 -> 6) (process-pc-gate-unit-flakes).

- 2026-12-11 progress: part 1 (core-bans) done in branch: removed 48 per-test timeouts below TEST_TIMEOUT_MS across 36 test files (not only core-bans), added tests/repo/test-timeout-floor.test.ts (TEST_TIMEOUT_MS now exported from vitest.config.ts; two deliberate short caps carry a timeout-floor-ok comment). Part 3 still open.
- 2026-12-11 verification (builder, no code change): on rebased main the 5 specs (conformance-ws, ideas-queue, e2e-idea-paths, test-timeout-floor, no-low-test-timeouts) pass, 4423 tests; core-bans 24 pass (0 `60_000`); conformance-ws (11 tests, real sockets) passed in one run taking 96 s on this loaded Mac, not reproduced as a failure. No new deterministic fix is evident from code. Only proposal 3 (e2e-idea-paths in the merge-queue precheck, `tools/ci/merge-queue-pure.ts`, frozen) stays open; idea stays in brainstorm.
- 2026-12-12: done: the precheck runs `tests/repo/e2e-idea-paths.test.ts` on idea and spec diffs (`IDEA_PATH_TESTS` rows in `RATCHET_TESTS_BY_PATH`, and `IDEAS_TESTS` in `mq-ideas-check-pure.ts` for idea-only branches), guarded by `tests/repo/merge-queue-e2e-idea-paths-ratchet.test.ts`; the core-bans timeout fix and `tests/repo/no-low-test-timeouts.test.ts` are already on main.
