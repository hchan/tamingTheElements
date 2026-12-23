---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# Builder long runs: foreground is not possible past 180 s

Rokcore builder report: the Bash tool moves calls over 180 s to the background, and tools/ci/wait-until.sh refuses in agent worktrees without TTE_WAIT_UNTIL_OK=1, so 'foreground' sims ran in the background and the builder ended its turn twice with a run pending. Fix the brief template and wp-implementer.md to say: run long jobs with run_in_background and wait for the notification before ending the turn; decide whether wait-until should allow agent worktrees.

## Outcome

Re-landed (first attempt 610c3c368 was reverted: it rewrote the `Long runs:` line and broke tests/repo/builder-no-pending-bg-runs.test.ts). The single `Long runs:` line in `.claude/agents/wp-implementer.md` now keeps every phrase that test pins and adds: the Bash tool moves calls over about 180 s to the background, so start them with `run_in_background` and wait for the completion notification; never start a `wait-until` helper, polling loop or `sleep` to watch a background run. New pin: tests/repo/wp-implementer-long-runs.test.ts (fails on main's file).

wait-until decision: tools/ci/wait-until.sh on main has no agent-worktree refusal (no `TTE_WAIT_UNTIL_OK` in the script; the refusal exists only as the open idea builder-wait-until-guard-1223). Keep the script unchanged: it stays a bounded helper for the coordinator and for waits on something that is not the builder's own job. Builders are steered off it by the brief rule above; any guard belongs to builder-wait-until-guard-1223, not here.
