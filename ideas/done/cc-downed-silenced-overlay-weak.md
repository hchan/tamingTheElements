---
status: done
added: 2026-11-28
---

# Downed and silenced overlays are too thin at game size

Real-game shots (.scratch/cc-shots2, tests/e2e/cc-fx-shot.spec.ts): iced reads well (frost diamond plus chips), dazed reads (two motes plus ring, a little blobby). Downed is only a few thin grey lines under the feet and silenced a thin pale X-diamond above the head; both are easy to miss against the brown floor. Colour brightening in cc-fx-look.ts helped a little only. Needs thicker or filled shapes in cc-fx-parts.ts (downed: dust puff and a wider scuff band; silenced: a filled muzzle glyph or a gag ring at head height), or the lying/tint pose from cc-pose-wiring.

Shipped 2026-11-28 (cc-downed-silenced-overlay-weak): downed is a wide double ground ring, eight scuff rays, chunky dust and chip stars; silenced is a glow disc with a double ring and double slash over the head. Shots: .scratch/cc-shots3/cc-downed.png, cc-silenced.png (before: .scratch/cc-shots2).
