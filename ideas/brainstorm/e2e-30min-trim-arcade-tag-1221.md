---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-tag.spec.ts wall time

Goal: cut the solo wall time of `tests/e2e/arcade-tag.spec.ts` (about 57 s of wall share nightly) by at least 15% without losing coverage. Replace wall-clock waits with stepped ticks or condition polls, shorten cooldown waits to the exact constant. Drop a test only when another e2e spec and a unit test both cover it.
