---
status: idea
added: 2026-12-20
priority: high
class: process
---
# pool:check releases orphan claims (pool-check-release-orphan-claims-1220)

On 2026-12-20 the claim `e2e-trim-big-loops-1220` (files tests/e2e/ability-fx.spec.ts and 4 more) was 4 h old, had no
idea file on main or any branch, no worktree branch and no live agent, yet it blocked a new builder with exit 23 until the coordinator
ran `pool:check --release` by hand. `--next` did not list it as stale.

Fix: `splitStaleClaims` (tools/ci/pool-check.ts) also treats as stale a claim older than 2 h whose slug has no idea file on main or
on any local branch, and `--next` releases it with the usual `released stale claim` line.

Test: a repo test with a fake claims dir: a 3 h old claim with no idea file is released by `--next`; a 3 h old claim with an
in-progress idea is kept.
