---
status: done
added: 2026-12-29
priority: medium
class: bug
---

# slo:check from a worktree reports every launchd job stale

## Problem

`pnpm slo:check` in a git worktree ran that worktree's `nightly-install.ts --check`, which renders the plists with the worktree path.
The installed plists name the main checkout, so all 23 jobs read stale.

## Outcome

`launchdReds` in tools/ci/slo-check.ts runs the main checkout's script and tsx (parent of the common git dir), so the verdict is the same
from any worktree and a real stale job is still reported. Test: `tests/repo/slo-check-launchd-worktree.test.ts`.

Not changed: `pnpm nightly:install --check` run directly in a worktree still reads every job stale.
