---
status: done
added: 2026-12-22
priority: high
class: bug
---
# PC gate red on a7caec6: announcer mock and git identity

PC gate:commit on a7caec6 (job raw-20261222-140643-unit-e295ed) had 12 reds in 3 files:

- 10 in src/game/scenes/arena-input.test.ts and arena-input-effects.test.ts: `No "withHistory" export is defined on the "../a11y/announcer" mock` (arena-input.ts now wraps the announcer with `withHistory`).
- 2 in tests/repo/merge-queue-stale-fork-merge-fallback.test.ts: `mergeMainInWorktree` commits with no `-c` identity, and the repo setup forces `GIT_CONFIG_GLOBAL=/dev/null`, so git auto-detects one. That works on a Mac (hostname has a domain) and fails on the Linux PC.

## Outcome

Both mocks gain a pass-through `withHistory`. tests/setup/git-env.ts sets a fixed GIT_AUTHOR/COMMITTER identity for every repo test. tests/repo/git-env-isolation.test.ts ("a commit with no -c identity works even where git cannot auto-detect one") fails on the old setup with "Author identity unknown" and passes with the fix.
