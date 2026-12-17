---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# pc:gate tick skip line shows the next slot

When `pc:gate tick` skips with `a gate was already submitted this clock hour`, the line now ends
`; next slot in N min` (pure `nextSlotMinutes` in `tools/ci/pc-gate-next-slot.ts`, mirrors the hourStart in `decide()`).
