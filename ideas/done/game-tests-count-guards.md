---
status: done
added: 2026-12-13
priority: low
---

# Count guards in two game tests

`gpu-layer-probe.test.ts` looped over `f.members` without asserting it was non-empty, and `sound-map.test.ts` looped over cues behind `if (cue)`
without counting them, so both could pass vacuously. Added `expect(f.members).toHaveLength(50)` and a checked-cue count of at least 5.
