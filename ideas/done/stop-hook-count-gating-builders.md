---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Stop hook counts builders gating in the background; builder briefs fix gate order

Problem: stop-agent-pool.sh miscounts builders whose gate runs in the background; builders also amend after a gate starts, leaving stale gate runs.
Change: count gating builders as running; add brief rules: mutation check before the gate, gate only after the final commit, never amend after a gate starts, cancel older gate runs first.
Files: .claude/hooks/stop-agent-pool.sh, the builder brief template, hook test.
