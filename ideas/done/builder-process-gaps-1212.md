---
status: done
added: 2026-12-12
priority: low
---

# Three process gaps seen on 2026-12-12 (one filing)

Found while clearing a red PC gate and a freeze hold; each is small and measured, none is diagnosed beyond what is stated.

1. **Missing tier entry reds the unit gate.** `hero-facing-move-shots.spec.ts` landed (941c94cb3) without an entry in `tools/ci/test-tiers.json`, so `tests/repo/test-tiers.test.ts` failed the PC unit gate on 329f983 and froze main until the fix (test-tiers-hero-facing-move-1212). Next: add a line to the builder brief template (or a pre-merge check in `merge:queue`'s cheap check) that a new e2e spec needs its tier entry.
2. **`mq-add.sh` does not add `--fix` under a freeze.** The row for the tier fix sat for about 7 minutes because the runner holds non-`--fix` rows while main is red; nothing printed that. Next: have `mq-add.sh` read `pc:gate status` and warn (or tag `--fix` only when the caller says the branch is a red fix).
3. **Run-3 `e2e ran on:` line repeats run 2's job id.** The known-red retire builder (adc65d2) saw run 3's header name job 20261212-225238-short-f3d1d3 while its `e2e ran on:` line repeated run 2's job id (raw-20261212-221304-short-5604f8). Suspect a stale ledger line in the router. Next: compare the router's ledger rows for those two jobs.

Item 3 finding (builder-process-gaps-1212, 2026-12-12): no stale ledger line. The `e2e ran on:` line is built from `note.id`, which `runQueued` (tools/ci/e2e-route-remote.ts) sets to the id `submitRaw` returns; the header `PC queue job <id>` prints the router's own fresh `newId`. The server (tools/gpu-queue/ctl.py `find_dup`, `TTE_JOBS_REUSE_H` 12 h) keys jobs on the git tree and returns a prior job that exited 0 (`reused`) or a queued/running one (`coalesced`), so run 3 on an unchanged tree got run 2's raw id back (`queued raw-...5604f8`, and the `e2e sha: ... (same tree, reused job)` line). That is documented remote-side behaviour (.claude/rules/gpu-pc.md), not a router bug; no change made. Optional follow-up if wanted: have `submitRaw` expose the reply's `deduped` field and tag the line `[reused job]`. Separate latent hazard seen: e2e-route.ts line 327 prints `lastId`, so a later PC attempt that submits nothing would name the previous attempt's id.
4. **A merged sim branch keeps its pool claims.** On 2026-12-12 `signature-slot3-morblass` merged (5a3b1ada5) but `pool:check` still reported "sim slot held by signature-slot3-morblass for 1h49m" and refused three launchable sim ideas (exit 12) until `pool:check --release signature-slot3-morblass` dropped 2 claims by hand. Next: have `merge-queue` (or `--next`'s `releaseMergedClaims`) release a branch's claims when its row merges with rc=0, and find why `isMerged` did not catch it (the idea file was already in `ideas/done`). Add a test that fails without it. `tools/ci/merge-queue*` and `pool-check*` are frozen files, so this waits for the owner's thaw.
## 5. Scout briefs can name a test location no gate runs
Two scout briefs (oracle-restore-plan-test, visual-run-modes-test, 2026-12-12) put the new unit test next to the tool as `tools/**/*.test.ts`. `vitest.config.ts` includes only `src/**` and `tests/{repo,lint,sim}/**`, and no `tools/**/*.test.ts` exists on main, so that test would never run in any gate. A builder caught it for the visual one (it found "No test files found") and I redirected both to `tests/repo/`. Fix: `scout:check` (or the scout brief template) flags a `test:` path that no vitest project includes, and scout prompts say "tools are tested from tests/repo importing ../../tools/...". The check lives in `tools/ci/` (scout-check), not a frozen file.

## 6. A merge-queue refusal shows only as a bare rc=19
On 2026-12-12 two rows (`builder-process-gaps-1212`, `terrain-fire-burn-flip`) failed with `mq: <branch> rc=19` because the subject named a WP whose idea file was still in `ideas/brainstorm` on the branch. The reason is only in the runner log body, so the bare line looked like a lock or pacing failure and each cost a diagnosis step plus a requeue under a different id. Fix (needs a merge-queue thaw): print the refusal reason in the `mq:` result line, and let `mq-add.sh` warn when the subject's WP id has an open idea file on the branch. Workaround used: requeue with a subject id that is not an idea slug.

## Resolution (builder-process-gaps-1212, 2026-12-14)

1. Done: `repoGuardTests` in tools/ci/check-builder.ts now adds `tests/repo/test-tiers.test.ts` whenever a `tests/e2e/*.spec.ts` changes, so `pnpm check:builder` runs the tier ratchet before merge (merge-queue's cheap check already did via `RATCHET_TESTS_BY_PATH`). Test: tests/repo/check-builder.test.ts "adds test-tiers.test.ts for a new or changed e2e spec"; it fails without the change.
2. Recorded only: `mq-add.sh` lives in `~/claudetmp`, outside the repo, and its freeze warning already exists; nothing to change here.
3. Diagnosed above (reused/coalesced server job, not a router bug). The latent `lastId` hazard is already guarded in tools/ci/e2e-route.ts (`ranOn` uses `note.id` first and `lastId` only for an attach). No change.
4, 6. Need the merge-queue/pool-check thaw's follow-up: filed as ideas/brainstorm/merge-queue-claims-and-refusal-1214.md.
5. Filed in the same follow-up (scout-check change, not frozen).
