---
status: done
priority: low
added: 2026-12-08
---

# Kit names: signature trap labels

Pure `signatureTrapName(hero, flags)` in src/game/hud/kit-names.ts returns Grave Tusks, Brine Leech, Ashen Maw or Lava Crack when that hero's dark flag is on, else undefined; the eight flag and owner constants are exported from src/core/index.ts. Not wired into the HUD; no sim change. Parent: [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md).
