---
status: idea
added: 2026-12-01
sim: no
size: S
---
# Builders must never pkill or kill their own gates

Problem: builders repeatedly kill their own queued `gate:fast` runs (fx-10 on 2026-12-01: two runs exited 144 because the builder's own `pkill -f` pattern matched the gate wrapper), losing their place in an 18-deep cpu-slot queue.
Proposed change: add a "never `pkill`/`kill` a gate or its wait helper; one gate per branch" line to `.claude/agents/wp-implementer.md` step 6, plus a repo test pinning the line (like `wp-implementer-report-template.test.ts`). Optionally `gate:fast` logs who signalled it.
Blocked until the worktree now holding `.claude/agents/wp-implementer.md` merges.
