---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk guard: clear fetched e2e scratch of finished worktrees

Free space fell to about 5 GB on 2026-11-29; fetched e2e results in `.claude/worktrees/*/.scratch` were the cause (0.6 to 1.6 GB each in agent-* worktrees; gpu-job-server holds 4.2 GB and is not to be touched).

## Progress

- 2026-11-29: tier 6 in `tools/ci/disk-guard.sh`. For each `agent-*` worktree whose branch is an ancestor of main (`git merge-base --is-ancestor`) and that is not locked by a live pid or in use by a process, deletes `.scratch/remote-e2e`, `.scratch/pc-shots`, `.scratch/headless-shots`, `playwright-report`, `test-results`, logging each with its size. Never gpu-job-server, unmerged branches or ~/claudetmp. Runs below `T6_GB` (default `T1_GB`). Test: tests/repo/disk-guard-tier6.test.ts.
