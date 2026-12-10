---
status: done
priority: low
added: 2026-12-10
---

# Wire signature trap rows into the Guide Trap card

`enabledSignatureHeroes(flags)` (src/ui/screens/guide-data.ts) maps the six exported dark-trap flags to owner hero ids; `commonAbilities(bindings, flags)` appends `signatureTrapVariants(...)` rows to the Trap card, rendered by the existing guideVariant rows with a `data-hero` attribute (src/ui/screens/guide.ts). Real flags are all false, so the screen is unchanged. Chime, shell, devil, flutter and gnarl have no exported flags and are not covered. Parent: [signature-trap-guide-text](signature-trap-guide-text.md), [signature-slot3-pax](../brainstorm/signature-slot3-pax.md).
