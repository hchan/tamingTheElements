---
status: done
added: 2026-11-30
---

# PC priority minors (review)

Minors from review of the PC priority change:
- gateWasRed keeps priority high as long as main stays red; narrow it to the first resubmit.
- TTE_PC_PRIORITY=high is reserved for fix loops; say so in .claude/rules/gpu-pc.md.
- Add a flock around the queue add and jump.

Acceptance: each fixed, with a test for the narrowed gateWasRed.
