---
status: done
added: 2026-12-08
sim: no
size: S
---
# shock-parts test: one fake() helper for FakeText casts

Add `fake()` next to `asText` in src/game/fx/shock-parts.test.ts and replace the 8 inline `as unknown as FakeText` reads. No assertion text changes.
