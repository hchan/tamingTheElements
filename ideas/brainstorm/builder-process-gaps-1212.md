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
