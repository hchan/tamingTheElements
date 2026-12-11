---
status: done
added: 2026-12-08
sim: no
size: S
---
# cc-view-test-cast-helper

File src/game/fx/cc-view.test.ts only. Replace repeated inline `as unknown as X` casts with small module-level helpers, no assertion changes. Test: vitest run src/game/fx/cc-view.test.ts, same count, green. Acceptance: cast count 3 or less (was 7).
