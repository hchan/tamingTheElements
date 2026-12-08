---
status: done
added: 2026-11-29
---
# pool-check: findings-only merge is not "done"

`doneReason` in `tools/ci/pool-check.ts` treated any `Merge <slug>` on main as done (exit 10), including merges that only recorded
findings while the idea file was still in `ideas/brainstorm`. Those ideas were skipped though never implemented.

Fix: such a merge no longer counts; exit 10 needs `ideas/done/<slug>.md`, a probe symbol, or a merge with the idea no longer in brainstorm.
`--next` (via `launchableIdeas` in `pool-check-next.ts`) also skips ideas whose front matter has `blocked-by:` starting with `owner`.
Tests: `tests/repo/pool-check.test.ts`, `tests/repo/pool-next.test.ts`.
