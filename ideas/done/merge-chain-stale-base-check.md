---
status: done
added: 2026-11-28
---

# Chain scripts stop on a stale base

Follow-up of [merge-queue-stale-fork-threshold](../done/merge-queue-stale-fork-threshold.md): `merge:queue` now refuses a branch more than `MAX_FORK_BEHIND` first-parent commits behind main, but the chain scripts that merge several branches do not. Before each merge they should run `git merge-base --is-ancestor <base> <branch>` and stop with `staleForkMessage` (import from tools/ci/merge-queue-pure.ts). Acceptance: a chain-script test expects a stop on a stale base.
