---
status: done
added: 2026-12-01
---

# Rename the commit-pipeline skill to list-table-of-push-status; newest-green footer

## Problem

The skill name `list-table-of-commit-pipeline` did not say what the owner asks about (why a commit was or was not pushed), and the table did not show whether the newest PC green is fresh enough to be the nightly target.

## Done

- `.claude/skills/list-table-of-commit-pipeline/` renamed to `.claude/skills/list-table-of-push-status/`; frontmatter and docs/CLAUDE-SETUP.md updated.
- `pipeline:table` reports `newestGreen: {sha, ageH, behind, staleForNightly}` (reuses `newestGreen` from tools/ci/pc-greens.ts and `LAST_GREEN_MAX_AGE_MS` from tools/ci/nightly-target.ts) and prints one footer line in text mode; the skill outputs it as the third line.
