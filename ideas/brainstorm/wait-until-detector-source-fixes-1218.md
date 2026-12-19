---
status: idea
added: 2026-12-18
priority: medium
---
# Close the wait-until detector source gaps

The audit test `tests/repo/wait-until-audit-1218ao.test.ts` (branch `worktree-agent-aab8371614c8eaeaf`, queued for merge) pins four known gaps as `it.fails`.

- `.claude/hooks/bare-sleep-loop.mjs` misses `/bin/sleep`, `timeout 5 sleep 1`, and `for` loops that sleep.
- `parsePositive` in `tools/ci/touched-specs-match.ts` accepts `'99999999999999999999'`.

## Goal

Fix both source files so the detector flags those three forms and `parsePositive` rejects values beyond a safe integer.

## Files

- `.claude/hooks/bare-sleep-loop.mjs`
- `tools/ci/touched-specs-match.ts`
- `tests/repo/wait-until-audit-1218ao.test.ts`

## Acceptance

- The four `it.fails` pins become plain `it` and pass.
- Risk rows (`tools/ci`, `.claude`): run `gate:commit` on the PC before merging.
