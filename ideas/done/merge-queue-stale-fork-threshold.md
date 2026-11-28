---
status: done
added: 2026-11-28
---

# Merge queue and chain scripts refuse stale-fork branches

Problem: a builder branch forked many commits before main can merge cleanly but silently revert newer main work (the hurl-rock and ouroth cases in [efficiency-2026-11-23](../in-progress/efficiency-2026-11-23.md)). `efficiency-2026-11-23` item 1 adds a fork-point check at launch only; it has no commit-count threshold and the chain scripts do not check the base.

Proposed fix: `pnpm merge:queue` rejects a branch whose `git merge-base` with main is more than N commits behind main (N in one constant, default 20, set in the merge module, not hard-coded per call), and prints the command to rebase. The chain scripts run `git merge-base --is-ancestor <base> <branch>` before each merge and stop with the same message.

Acceptance: a repo test builds a throwaway branch 21 commits behind main and expects a refusal; a branch 5 commits behind passes; a chain-script test expects a stop on a stale base. The threshold is imported from one module by the test.

Shipped 2026-11-28 (merge-queue-stale-fork-threshold): `MAX_FORK_BEHIND` = 20 first-parent commits and `--allow-stale` in tools/ci/merge-queue-pure.ts / merge-queue.ts (exit 8); tests/repo/merge-queue-stale-fork.test.ts. Chain-script check not done: see merge-chain-stale-base-check.
