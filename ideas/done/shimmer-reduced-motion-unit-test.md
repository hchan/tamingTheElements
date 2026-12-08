---
status: done
added: 2026-11-30
---

# Unit test: shimmerAlpha stays at SHIMMER_STEADY under reduce motion

No test imports `shimmerAlpha` or `SHIMMER_STEADY` from `src/game/views/shimmer.ts`. Add a small unit test: `shimmerAlpha(t, true) === 0.5` for several ticks, and the non-reduced value stays within SHIMMER_MIN..SHIMMER_MAX and differs between two ticks.
