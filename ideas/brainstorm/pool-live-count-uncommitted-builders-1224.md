---
status: idea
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
