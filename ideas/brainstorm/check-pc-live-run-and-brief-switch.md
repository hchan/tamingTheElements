---
status: idea
added: 2026-11-30
---

# check:pc: one live PC run, then switch builder briefs to it

`pnpm check:pc` (branch builder-checks-on-pc) was tested only with a stubbed queue. Steps: (1) run it once live on a trivial change and a deliberately broken one; confirm `firstFailure` parses the real tsc, eslint and vitest log lines; (2) switch builder briefs and docs/OPTIMISTIC-CI.md from `check:builder` to `check:pc`; (3) decide whether `check:builder`'s PC path routes to `check:pc` (today it runs the full gate:commit on committed trees only). Sim: no.

Remaining: the live PC run (steps 1-3) is still owed because the PC is down; merge 6c8e20cd6 shipped only the stubbed-queue part.
