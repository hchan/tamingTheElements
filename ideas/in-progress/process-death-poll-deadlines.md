---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: low
---

# Process-death polls use a wall-clock deadline

pc-probe-queue and gate-fallbacks poll a killed child with a fixed iteration cap (1 s and 4 s), which can be too short under load. Switch both to a 10 s wall-clock deadline with a 50 ms step, as cpu-slot-settles and browser-slot tests do. Nothing under tools/ changes.
