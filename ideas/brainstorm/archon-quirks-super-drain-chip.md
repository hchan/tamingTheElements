---
status: idea
added: 2026-11-29
priority: medium
---

# Quirks chip row: super drain and Fiara falloff

Slice A of archon-special-piece-behaviours shipped chips for `fire-blast` (falloff) and `steal-health` (drain) only, read from ability ids via `@core/menu-index`. `RACE_SUPERS` (`drainPm`, slow sources) is not in the menu barrel, so super-drain chips (Fiara 35, Wispera Siren Gale 50) were left out; Fiara has `fireball`, not `fire-blast`, so she shows no falloff chip. Needs a small menu-index export of per-hero super quirks (src/core, a type-free data export, no sim change), then extend `ABILITY_QUIRKS` in `src/ui/screens/hero-panel.ts`.
