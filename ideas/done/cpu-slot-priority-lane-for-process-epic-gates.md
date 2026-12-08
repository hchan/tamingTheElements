---
status: done
added: 2026-11-30
---

# cpu-slot priority lane for process-epic gates

Problem: process-epic builders (HIGH per owner 2026-11-30) wait in the same cpu-slot queue as ordinary gates.

Acceptance:
- cpu-slot accepts a priority (env or flag) that lets process-epic gates go ahead of normal waiters.
- Normal waiters are not starved indefinitely (bounded).
- Test covers ordering.
