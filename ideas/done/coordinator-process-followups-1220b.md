---
status: done
added: 2026-12-20
size: S
priority: medium
---

# Coordinator process follow-ups, second batch (filed 2026-12-20)

Three small tooling slices found while running the 2026-12-20 queue. Each is its own S slice; tools only, no sim change.

1. **Runner prints failing tests on rc=21.** `~/claudetmp/mq-runner.sh` logs only `rc=21` when tests/repo is red after a merge; print the failing test names in the `mq:` row so no log dig is needed. (The runner lives outside the repo; move the printing into `tools/ci/merge-queue.ts` output.)
2. **`mq-add` rebuilds stale base commits.** A branch that carries a pre-rewrite commit (for example `b27579e66`, rewritten on main as `edf74cbe5`) is refused as "stray base commits"; cherry-pick the branch's own commits onto main automatically instead of refusing.
3. **`pc:gate tick` lists pending PC check jobs per builder worktree**, so the coordinator can tell "check still running" from "check failed" without reading each `cb.log`.

Test per slice: a failing test in `tests/repo/` on old main.
Files: `tools/ci/merge-queue.ts`, `tools/ci/mq-add*.ts` (or the repo copy of mq-add), `tools/ci/pc-gate.ts`.

## Progress

- DONE slice 1: rc=21 names (tools/ci/mq-repo-red-note.ts, already on main)
- DONE slice 3: `pc:gate tick` lists builder jobs (tests/repo/pc-gate-tick-pending-builders.test.ts)
- Slice 2 moved out of this idea: the mq-add builder took it.
## Outcome
All three slices merged 2026-12-20: 1 rc=21 failing-test names (tools/ci/mq-repo-red-note.ts, tests/repo/mq-repo-red-line.test.ts), 2 mq-add stale-base handling (d65a08bb9, tests/repo/mq-add-stale-base.test.ts), 3 pc:gate tick lists builder check jobs (8afeb42e5).
