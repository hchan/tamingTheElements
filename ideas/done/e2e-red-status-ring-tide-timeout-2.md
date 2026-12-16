---
status: done
added: 2026-12-16
priority: high
---

# status-ring tide (reduced motion) still exceeds 300 s on the PC

Nightly e2e at de63fb7: `tests/e2e/status-ring.spec.ts` "status ring tiles differ from no-status crops, tide (reduced motion)" hit `Test timeout of 300000ms exceeded`, although fd3c2ca9f already cut the shots from 20 to 14. Earlier splits: dbc547308 (state vs pixel), 3847e7ab9 (sweep reduced only), fd3c2ca9f (fewer windows). Goal: at least 2x headroom under 300 s under PC load, assertions keep their meaning, plus a repo guard on shots per test.
