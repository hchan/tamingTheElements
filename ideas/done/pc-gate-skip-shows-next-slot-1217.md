---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# pc:gate tick skip line shows the next slot

When `pc:gate tick` skips with `a gate was already submitted this clock hour`, the line now ends
`; next slot in N min` (pure `nextSlotMinutes` in `tools/ci/pc-gate-next-slot.ts`, mirrors the hourStart in `decide()`).

Result (2026-12-17): fixed on main by 43351763a, pinned by tests/repo/pc-gate-next-slot.test.ts
