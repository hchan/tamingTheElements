---
status: idea
added: 2026-12-12
priority: low
---

# Three process gaps seen on 2026-12-12 (one filing)

Found while clearing a red PC gate and a freeze hold; each is small and measured, none is diagnosed beyond what is stated.

1. **Missing tier entry reds the unit gate.** `hero-facing-move-shots.spec.ts` landed (941c94cb3) without an entry in `tools/ci/test-tiers.json`, so `tests/repo/test-tiers.test.ts` failed the PC unit gate on 329f983 and froze main until the fix (test-tiers-hero-facing-move-1212). Next: add a line to the builder brief template (or a pre-merge check in `merge:queue`'s cheap check) that a new e2e spec needs its tier entry.
2. **`mq-add.sh` does not add `--fix` under a freeze.** The row for the tier fix sat for about 7 minutes because the runner holds non-`--fix` rows while main is red; nothing printed that. Next: have `mq-add.sh` read `pc:gate status` and warn (or tag `--fix` only when the caller says the branch is a red fix).
3. **Run-3 `e2e ran on:` line repeats run 2's job id.** The known-red retire builder (adc65d2) saw run 3's header name job 20261212-225238-short-f3d1d3 while its `e2e ran on:` line repeated run 2's job id (raw-20261212-221304-short-5604f8). Suspect a stale ledger line in the router. Next: compare the router's ledger rows for those two jobs.

4. **A merged sim branch keeps its pool claims.** On 2026-12-12 `signature-slot3-morblass` merged (5a3b1ada5) but `pool:check` still reported "sim slot held by signature-slot3-morblass for 1h49m" and refused three launchable sim ideas (exit 12) until `pool:check --release signature-slot3-morblass` dropped 2 claims by hand. Next: have `merge-queue` (or `--next`'s `releaseMergedClaims`) release a branch's claims when its row merges with rc=0, and find why `isMerged` did not catch it (the idea file was already in `ideas/done`). Add a test that fails without it. `tools/ci/merge-queue*` and `pool-check*` are frozen files, so this waits for the owner's thaw.

## 5. Scout briefs can name a test location no gate runs

Two scout briefs (oracle-restore-plan-test, visual-run-modes-test, 2026-12-12) put the new unit test next to the tool as `tools/**/*.test.ts`. `vitest.config.ts` includes only `src/**` and `tests/{repo,lint,sim}/**`, and no `tools/**/*.test.ts` exists on main, so that test would never run in any gate. A builder caught it for the visual one (it found "No test files found") and I redirected both to `tests/repo/`. Fix: `scout:check` (or the scout brief template) flags a `test:` path that no vitest project includes, and scout prompts say "tools are tested from tests/repo importing ../../tools/...". The check lives in `tools/ci/` (scout-check), not a frozen file.
