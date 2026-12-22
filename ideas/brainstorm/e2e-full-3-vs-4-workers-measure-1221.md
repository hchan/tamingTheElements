---
status: idea
added: 2026-12-21
priority: high
class: process
---

# Measure full e2e with 3 workers against 4

The last full e2e (4 workers, PC) took 38.3 min wall with 18 timedOut attempts, 22 retries (1309 s) and PC load1 about 40 on 12 cores. Run one full e2e with the existing `--workers 3` router flag and compare wall time, timeouts and retries. Record both numbers in the idea Outcome and set the default to the faster setting.
