---
status: done
added: 2026-11-30
sim: no
size: small
---

# Review minors: cpu-slot test

Minors from the cpu-slot review.

- In the SIGTERM test, `child.kill` is not in a `finally`, so a failed assertion leaks the child.
- The queue-wait-cancelled path is uncovered; add a test.
