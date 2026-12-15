---
status: done
added: 2026-12-15
priority: low
---

# Bench heal pip shot asserts ready differs from cooling

tests/e2e/bench-heal-pip-shot.spec.ts attached the ready and cooling shots but never compared them. It now asserts the two buffers differ.
