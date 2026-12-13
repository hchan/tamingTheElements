---
status: done
added: 2026-12-13
priority: low
---

# Vertical dash and cast lean side

`pose-layer.ts` turned the 8-way dir into a lean side with `d === 0 || d === 1 || d === 7 ? 1 : -1`, so dirs 2 (up) and 6 (down) always leaned
left, wrong for a hero facing right. Fixed with one helper, `leanSide(slot, dir)`, used by the `dashed` case and `castFrom()`: a dir with no x part
uses the hero's facing (`this.s.face`), right if that is vertical too. Dirs 0, 1, 3, 4, 5, 7 are unchanged. Melee and other projectile casts go through
`castFrom` or have no lean, so the one helper covers them. Tests in `src/game/views/pose-layer-poses.test.ts`.
