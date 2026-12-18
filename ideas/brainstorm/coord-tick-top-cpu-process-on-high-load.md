---
status: idea
added: 2026-12-17
priority: low
---

# coord-tick-top-cpu-process-on-high-load

Goal: when coord:tick sees high load1, print the top CPU processes (name and percent only).

Why: a high-load back-off needs the cause named, not just the number.

Acceptance: above the load cap the tick adds a 3-line top-CPU list; test with a stubbed ps.
