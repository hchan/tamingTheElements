---
status: done
added: 2026-11-30
---

# Abandoned claims auto-release

`pnpm coord:show` lists "abandoned claims" (no running agent in live.md) every tick and each needs a manual `pool:check --release`.

Add `pnpm pool:check --release-abandoned [--yes]`: releases only claims whose slug is listed abandoned, whose newest claim is 60+ min old, and whose idea is done or whose worktree shows no activity. Dry run by default; coord:show prints the command. Code in tools/ci/pool-release-abandoned.ts, test in tests/repo/pool-release-abandoned.test.ts.
