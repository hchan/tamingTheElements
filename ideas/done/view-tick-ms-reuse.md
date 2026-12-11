---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse TICK_MS from core in four view files

ambient-overlays-view.ts, clash-view.ts, pose-motion.ts and projectile-view.ts each kept a private `const TICK_MS = 20`. Import `TICK_MS` from `@core/index` instead (exported via data/types, equals 20). Behaviour identical. Exported copies elsewhere stay.
