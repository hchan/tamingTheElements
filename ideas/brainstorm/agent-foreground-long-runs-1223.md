---
status: idea
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# Builder long runs: foreground is not possible past 180 s

Rokcore builder report: the Bash tool moves calls over 180 s to the background, and tools/ci/wait-until.sh refuses in agent worktrees without TTE_WAIT_UNTIL_OK=1, so 'foreground' sims ran in the background and the builder ended its turn twice with a run pending. Fix the brief template and wp-implementer.md to say: run long jobs with run_in_background and wait for the notification before ending the turn; decide whether wait-until should allow agent worktrees.
