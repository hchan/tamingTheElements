---
status: done
priority: low
added: 2026-12-10
---

# Signature trap label wire

The Trap box label (`buildSlots`) and tooltip title (`slotTip`) use `signatureTrapName(hero)` when it returns a name, else `trapShortOfElement` / `trapNameOfElement`. `SignatureTrapFlags` gained the Bloat Slime (`slime`, ishimi) and Rime Urchin (`urchin`, morblass) owners; core exports `BLOAT_SLIME_ENABLED`, `RIME_URCHIN_ENABLED`, `SLIME_OWNER`, `URCHIN_OWNER`. `ArcadeBar.hero` (optional) carries the hero id and `buildSlots` takes injected flags as a fifth argument; tests inject flags (Grave Tusks on, Spike off). With the real flags (all false) nothing visible changes. `arcadeBarOf` does not set `hero` yet because the render view exposes no hero id; that read-out is the remaining step. Parent: [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md).
