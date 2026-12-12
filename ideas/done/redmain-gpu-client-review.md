---
status: done
added: 2026-12-11
sim: no
priority: high
---

# redmain-gpu-client-review

tests/repo/gpu-client-review.test.ts went red after the poll ssh connect retry (c8f173bb3): the wait loop's unreachable window math is distorted by per-call retry backoff. Fix: the wait loop's `ask` does not retry (it counts its own failures).
