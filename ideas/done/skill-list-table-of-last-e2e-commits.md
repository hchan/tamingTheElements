---
status: done
added: 2026-12-01
---

# Skill: list the last nightly e2e runs as a table

Read-only counterpart of `/list-table-of-last-gate-commits`. `pnpm e2e:runs [--n 24] [--json]` (tools/ci/e2e-runs.ts) reads `tte-gate/nightly-history.jsonl` and prints commit, start, finish, duration, state, failed/flaky/unrecorded counts, machine, behind-main and whether the sha was a PC green, plus a footer (newest run age, consecutive non-pass nights, newest not-run reason). Skill: `.claude/skills/list-table-of-last-e2e-commits/SKILL.md`. Test: tests/repo/e2e-runs.test.ts.
