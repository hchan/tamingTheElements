---
status: done
class: process
added: 2026-12-20
priority: medium
---

# Agents that finished but wait on a PC gate are listed apart from free slots

Source: the coordinator, 2026-12-20 tick efficiency lines.

ListAgents shows these builders as `completed` while they wait on their own PC gate, so a count reads as free slots (seen 2026-12-20: four of five). `coord:show` should list "waiting on gate" builders separately, taken from each worktree .scratch/check-pc.log (submitted, no exit line).

files: tools/ci/coord-show.ts (or coord-tick.ts) and a test. acceptance: a fixture log with a job id and no exit line counts as waiting.

## Outcome

`coord:show` prints a `== waiting on gate ==` block (tools/ci/coord-waiting-gate.ts); test: tests/repo/coord-waiting-gate.test.ts.
