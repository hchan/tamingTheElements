---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Ready list: resolve rows for dead or landed branches bury real work

## Goal

`ready.md` keeps a `resolve-<branch>` row only while the branch still exists and has commits that main lacks.

## Files

- `tools/ci/coord-ready-notes.ts`
- `tools/ci/coord-state.ts`

## Outcome

`coord:show` (run by every coordinator tick) prunes `ready.md` before printing it. A row and its note go when the branch is
gone, is an ancestor of main, or `git cherry main <branch>` shows no `+` line (at most 10 such checks a run, 15 s budget,
least recently checked first). A git failure keeps the row, other rows are untouched and no branch is deleted.

Tests: `tests/repo/coord-ready-prune.test.ts`.
