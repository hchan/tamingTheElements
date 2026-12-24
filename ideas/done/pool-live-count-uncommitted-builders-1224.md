---
status: done
added: 2026-12-24
priority: medium
class: bug
---

# A builder that has not committed yet counts as live

Observed 2026-12-24: five builders were running, but the Stop hook said "~4 of 5" and ordered a sixth launch, and
`pnpm pool:check --live` printed `merged` for a builder with six live processes.

Cause: the Stop hook's interim block (`.claude/hooks/stop-agent-pool.sh`) and `liveRows` (`tools/ci/pool-live-builders.ts`)
both treat a worktree whose HEAD is an ancestor of main as merged and skip it. A builder that has not committed yet has
exactly such a HEAD, even while its own background runs are alive.

Goal: a claimed worktree with a live process whose cwd is inside it counts as a live builder in both, whether or not its
HEAD is in main. An ancestor HEAD with no live process stays `merged` / not counted; a removed worktree too.

## Outcome

Fixed (2026-12-24). In both places a live process inside a claimed worktree now wins over "HEAD is in main".

- One definition of "a live process": `pidsInside` in `tools/ci/pool-live-builders.ts`. `pool:check --live` uses it directly; the
  Stop hook passes only the claimed worktrees whose HEAD is already in main to the same file as a CLI (one `lsof`, under the
  hook's time limit, fail-open). On this Mac the whole hook took about 2 s with five live builders.
- A removed worktree stays `merged` / not counted (process cwds that no longer exist are dropped).
- Leftovers: an `esbuild` service alone no longer counts. Other long-lived helpers left in a finished, merged worktree (a dev or
  preview server, a `tail`) still count it until its claim is released (the merge queue releases it on landing) or is 6 h old.

Tests: `tests/repo/pool-live-builders.test.ts`, `tests/repo/stop-hook-uncommitted-builder.test.ts`.
