---
status: done
priority: low
added: 2026-12-08
---

# Frame-trace test DOM allowlist fix

tests/repo/frame-trace-buff-deterministic.test.ts imports src/game/app/training-frame-trace.generated, which tripped tests/repo/no-dom-imports-in-tests. The module has no imports and no DOM or Phaser use (pure data), so it was added to SAFE.
