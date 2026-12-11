---
status: done
added: 2026-12-07
sim: no
size: S
---

# slo:check prints its own exit code

## Problem

`pnpm slo:check` signals ok/warn/breach/escalate only through its exit code (0, 30, 31, 32). Piping it through `tail` in zsh hides that code.

## Done

`main` in tools/ci/slo-check.ts now prints `slo-check exit N` as the last stdout line (also for `--ack` runs; `--json` stays pure JSON). All existing lines are unchanged. Test: tests/repo/slo-check-prints-exit.test.ts.
