---
status: idea
added: 2026-11-30
---

# Nightly fix loop sets TTE_PC_PRIORITY=high

Problem: the nightly fix loop's retries of a red do not jump the PC queue; only the spec-list match does.

Acceptance:
- The nightly fix loop exports TTE_PC_PRIORITY=high for its e2e retries so they jump the PC queue.
- A test fails without it (env asserted on the spawned retry).
