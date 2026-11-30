---
status: done
added: 2026-11-30
---

# check:pc: one live PC run, then switch builder briefs to it

`pnpm check:pc` (branch builder-checks-on-pc) was tested only with a stubbed queue. Steps: (1) run it once live on a trivial change and a deliberately broken one; confirm `firstFailure` parses the real tsc, eslint and vitest log lines; (2) switch builder briefs and docs/OPTIMISTIC-CI.md from `check:builder` to `check:pc`; (3) decide whether `check:builder`'s PC path routes to `check:pc` (today it runs the full gate:commit on committed trees only). Sim: no.

## Done 2026-11-30

Live runs: trivial exit 0 (raw-20261130-035839-unit-074386); tsc red FIRST FAILURE src/zz-break.ts:1 (raw-20261130-050129-unit-06f496; an earlier try exited 94, job rc 95); eslint red (raw-20261130-040934-unit-3d57ae) printed an absolute PC path, parser fixed to repo-relative; vitest red tests/repo/zz-break.test.ts:3 (raw-20261130-044425-unit-d7b0d0). Briefs and OPTIMISTIC-CI.md now say check:pc. Step 3 (check:builder routing to check:pc) left open.
