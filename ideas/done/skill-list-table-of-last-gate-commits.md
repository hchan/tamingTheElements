---
status: done
added: 2026-12-01
sim: no
size: S
blocked-by: pc-greens-command
---

# Skill: list-table-of-last-gate-commits

blocked-by: pc-greens-command

## Problem
There is no quick view of the last green gate commits, so nobody can see how stale the newest green is or which daytime hours were missed.

## Proposed change
Add `.claude/skills/list-table-of-last-gate-commits/SKILL.md` in the style of `progress-of-ideas-getting-done-and-merges`. Read-only, always a TABLE, default N=24, runs `corepack pnpm -s pc:greens --n N --json`. Columns: #, commit (sha + subject), started, completed (local), duration, machine (PC/Mac), behind main, nightly used. Footer: hours since the newest green and missed daytime hours. Add a row to the skills table in `docs/CLAUDE-SETUP.md`.

## Fix
Added the skill (flags documented: `--n`, `--json` only) and its row in `docs/CLAUDE-SETUP.md`.

## Test
`tests/repo/claude-setup.test.ts` passes (skill listed in the docs table, frontmatter valid).
