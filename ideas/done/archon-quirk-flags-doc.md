---
status: done
priority: low
sim: no
added: 2026-12-10
---

# archon-quirk-flags-doc

Docs only. Section 2.33 of [FUN-DESIGN](../../docs/FUN-DESIGN.md) documents the three dark Archon quirk flags of [archon-special-piece-behaviours](../brainstorm/archon-special-piece-behaviours.md): `STILL_CAST_ENABLED` with `stillCastTicks`, `CAST_ABORT_ENABLED`, and `PROJECTILE_FALLOFF_ENABLED` with `PROJECTILE_FALLOFF`. All are false. `tests/repo/archon-quirks-doc.test.ts` pins the names, the false values and the 25-tick still cast against the exports.
