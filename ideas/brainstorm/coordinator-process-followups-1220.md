---
status: idea
added: 2026-12-20
size: S
priority: low
---

# Coordinator process follow-ups (one idea, filed 2026-12-20)

Small tooling gaps hit during the 2026-12-19/20 merge and refill loop. One slice each, take any in order:

- `pool:check --next`: annotate briefs that are queued, in flight or already fixed on a queued branch, and print how many unblock when the held sim slot frees.
- `pool:check --claim`: accept an idea file that exists only on the builder's branch (today exit 13).
- `mq-add.sh`: refuse a branch already in `mq.queue`; show the lock holder and queue position.
- merge runner: on rc=20 merge main into the branch and retry once; on rc=21 print the failing test names.
- e2e router: compare the proof sha with the sha main had at submit time, not at the end (exit 99 after main moves mid-run).
- e2e durations sync: touch only the branch's own specs.
- Investigate why non-fix rows landed during the 22:30-07:00 freeze.

Test: each slice adds a `tests/repo` case that fails without it.
- done (check-builder result file): `pnpm check:builder` now writes `.scratch/check-builder-result.json` in the worktree when it ends, even on a red or a throw (`tools/ci/check-builder-result.ts`, wired through `runWithResultFile` in check-builder.ts). Fields: `sha` (HEAD), `exit`, `gateRanOn` (the last `gate ran on:` line), `jobId` (from `gate: submitted <id>`) and `finishedAt` (ISO). The coordinator can read it after the builder agent has ended. Test: `tests/repo/check-builder-result-file.test.ts`.
- DONE slice: rc=20 retry (mq-runner merges main into the branch and requeues once; tests/repo/mq-runner-rc20-retry.test.ts)
- DONE slice: rc=21 names (mq-repo-red-note.ts, already on main)
