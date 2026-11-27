---
status: done
added: 2026-11-15
---

# Pose VFX anchors at k=2

Pose-layer effects anchor on sim coordinates, not the k=2 fit box. Check offsets for lean and recoil VFX at the walls.

Done: 2026-11-27. PoseVfx anchors on the drawn (visual) box centre via `vfxAnchor` (pose-vfx-math.ts), tested at k=2 and at the wall.
