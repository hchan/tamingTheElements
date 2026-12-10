---
status: done
priority: low
added: 2026-12-08
---
# Frame trace: heals at full health

Goal: heal casts at full health showed only the cooldown tick. `measure()` in tools/gen/gen-frame-trace.ts now halves the caster's hp before casting and treats the first hp rise as `buff` (a `via` field records hp, status or cooldown). The table is unchanged (the heals land on tick 0 either way); tests/repo/frame-trace-heal.test.ts proves heals are now detected by hp, not the cooldown fallback, and that a second run is identical. No sim change.
