---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Remove wall-clock waits from tests/e2e/arcade-tag.spec.ts (e2e-30min-arcade-tag-waits-1221)

Goal: no real-time holds or hovers in arcade-tag.spec.ts; step sim ticks or wait on conditions. Test: the spec itself, before and
after through the router. Acceptance: green and at least 10% faster, else reverted with the numbers recorded.
