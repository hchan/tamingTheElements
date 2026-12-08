---
status: done
added: 2026-11-30
---

# pool:check skips ideas whose only step is a running gate

Problem: an idea whose only remaining step is a gate already running (PC gate or nightly) is still offered to builders, who can only wait.

Acceptance:
- pool:check --next and --claim skip such ideas and print the running gate.
- Test with a fake running-gate state.
