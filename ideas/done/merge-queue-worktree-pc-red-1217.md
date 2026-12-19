---
status: done
added: 2026-12-17
priority: high
size: S
sim: no
---

# merge-queue-worktree.test.ts red on the PC (2 rebaseInWorktree tests)

PC gate job raw-20261217-150200-unit-d5a8aa (0e99103): "rebases a stale branch onto main HEAD without conflict" (line 83) and "auto-resolves a conflict limited to the owed-reruns ledger" (line 105) got false instead of true. Both pass on the Mac.

Root cause: `rebaseInWorktree` spawns `git rebase` with `process.env`, but the test put the author/committer identity and `GIT_CONFIG_GLOBAL=/dev/null` only in its local `ENV` (used for the test's own git calls). The Mac has a global git identity, so the helper's rebase replay could commit; the PC has none, so `git rebase` died with "unable to auto-detect email address" and the helper returned false. Reproduced on the Mac by dropping the identity from `process.env` while `user.useConfigOnly=true`: exactly these 2 tests fail, the other 11 pass.

Fix: the test exports identity, config isolation and `user.useConfigOnly=true` to `process.env` in `beforeAll` and restores them in `afterAll`. Production code is unchanged (real runs have an identity).

## Acceptance

- `pnpm exec vitest run tests/repo/merge-queue-worktree.test.ts` passes 13 of 13.
- With the identity vars blanked in `process.env` (useConfigOnly on) the same 2 tests fail (failing-first, shown 2026-12-17).
- eslint of the test file exits 0; spawn-timeout-guard, no-tmpdir-in-tests, file-size, tools-ci-headers pass.

Result (2026-12-17): fixed on main by 5bc14f6ef, pinned by tests/repo/merge-queue-worktree.test.ts
