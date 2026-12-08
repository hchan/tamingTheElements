---
status: done
added: 2026-11-30
---

# Stop hook and tick report cpu-slot queue depth

Problem: refill decisions use load1 alone; builders queued on cpu-slot do not show, so a launch can deepen a queue that load1 does not reveal.

Acceptance:
- The Stop hook and the tick print the cpu-slot queue depth next to load1.
- Refill decisions use both; the threshold is a constant tests import.
