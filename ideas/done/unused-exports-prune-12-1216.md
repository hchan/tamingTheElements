---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune unused exports in game and ui (pass 12)

Twelfth pass. Scanned src/game and src/ui for exported names mentioned in no other file of src, tests or tools. 15 lost the `export` keyword: clampLifePm, BINDINGS_VERSION, BINDINGS_VERSION_KEY, CHIME_BONES, DEVIL_BANDS, AssistChip, AuraBox, AuraKind, AuraShape, BackStyle, BiteFx, BoxRect, BreathFx, BurstPath, BurstShape. Many candidates remain for later passes.
