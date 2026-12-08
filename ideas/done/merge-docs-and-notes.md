---
status: done
added: 2026-11-27
---

# Unmerged branches: docs drift and AI-stun note

Four finished one-commit branches, docs/idea text only, all queued. None touches src/core, goldens or shared files (REPO-MAP.md untouched). No duplicates. Next step for all: merge via merge:queue.

- wt-docs-drift10 `6a669125`: DETERMINISM.md, stun immunity is 30 ticks.
- wt-docs-drift11 `056e1715`: ARCHITECTURE.md, stale charge and super constants.
- wt-docs-drift13 `28385b1d`: OPTIMISTIC-CI.md, plan path and pool target 10.
- wt-ai-stun1 `26d2be06`: adds a sim-blocked repro note to ideas/brainstorm/ai-stunned-overlap-open-field.md.

Shipped (2026-11-28): drift10, drift11, ai-stun1 were already on main (merge-backlog-sweep); drift13 landed on branch merge-docs-and-notes (conflict resolved: kept ideas/done/always-5-agents.md path plus the raised-to-10 note).
