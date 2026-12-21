---
status: done
added: 2026-12-20
size: S
priority: low
---

# Coordinator process follow-ups (one idea, filed 2026-12-20)

Small tooling gaps hit during the 2026-12-19/20 merge and refill loop. One slice each, take any in order:

- `pool:check --next`: annotate briefs that are queued, in flight or already fixed on a queued branch, and print how many unblock when the held sim slot frees. (Slice done 2026-12-20: hiddenLine names the sim holder and unblock count; annotating queued/in-flight/fixed briefs remains.)
- `pool:check --claim`: accept an idea file that exists only on the builder's branch (today exit 13).
- `mq-add.sh`: refuse a branch already in `mq.queue`; show the lock holder and queue position.
- merge runner: on rc=20 merge main into the branch and retry once; on rc=21 print the failing test names.
- e2e router: compare the proof sha with the sha main had at submit time, not at the end (exit 99 after main moves mid-run).
- e2e durations sync: touch only the branch's own specs. DONE (2026-12-20): `--from` merges into the recorded file, `--full` replaces it; tests/repo/e2e-durations-partial-run.test.ts.
- [x] DONE 2026-12-20: Investigate why non-fix rows landed during the 22:30-07:00 freeze. Cause: there is no clock freeze; merge:queue refuses rc=13 only when pc-gate-status.json freeze.on (red gate, isFrozen). Gate passed 04:43 (log), lifting it, so non-fix rows landed 04:15-04:41 (earlier a172 rows were held rc=13 while red). tools/ci/mq-freeze-note.ts wrongly told queuers the 22:30-07:00 window freezes merges; fixed to print only under the gate freeze (tests/repo/mq-add-freeze-note.test.ts). If a clock freeze is wanted, it is a new feature (isFrozen OR inQuietHours); ~/claudetmp scripts are not at fault (runner just retries rc=13).

Test: each slice adds a `tests/repo` case that fails without it.
- done (check-builder result file): `pnpm check:builder` now writes `.scratch/check-builder-result.json` in the worktree when it ends, even on a red or a throw (`tools/ci/check-builder-result.ts`, wired through `runWithResultFile` in check-builder.ts). Fields: `sha` (HEAD), `exit`, `gateRanOn` (the last `gate ran on:` line), `jobId` (from `gate: submitted <id>`) and `finishedAt` (ISO). The coordinator can read it after the builder agent has ended. Test: `tests/repo/check-builder-result-file.test.ts`.
- `pool:check --next`: annotate briefs that are queued, in flight or already fixed on a queued branch, and print how many unblock when the held sim slot frees.
- `pool:check --claim`: accept an idea file that exists only on the builder's branch (today exit 13). DONE: `--branch <name>` reads the idea via `git show` (tools/ci/pool-check-branch.ts, tests/repo/pool-check-branch.test.ts).
- e2e durations sync: touch only the branch's own specs.
- Investigate why non-fix rows landed during the 22:30-07:00 freeze.
- DONE slice: rc=20 retry (mq-runner merges main into the branch and requeues once; tests/repo/mq-runner-rc20-retry.test.ts)
- DONE slice: rc=21 names (mq-repo-red-note.ts, already on main)
