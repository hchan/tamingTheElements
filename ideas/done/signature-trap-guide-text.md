---
status: done
priority: low
added: 2026-12-10
---

# Guide text for signature slot-3 traps

`SIGNATURE_TRAP_TEXT` (hero id to name and one-line effect, src/core/data/text-ids.ts) and the pure `signatureTrapVariants(enabled)` (src/ui/screens/guide-data.ts) cover the Help text item of the signature-slot3-* ideas: eleven names (Grave Tusks, Brine Leech, Ashen Maw, Lava Crack, Bloat Slime, Rime Urchin, Resonance Chime, Stone Shell, Dust Devil, Ember Flutter, Gnarlroot). Nothing enabled gives an empty list, so the Trap card is unchanged. Not wired to the Guide view yet: the flags are all false, so the screen will call it with the enabled hero ids when a flag goes live. Tests in src/ui/screens/guide-data.test.ts. Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md).
