---
status: done
sim: no
size: S
added: 2026-12-08
---

# hero-info local secs(ms) clashes with ability-text secs(ticks)

`src/ui/screens/hero-info.ts` defines a private `secs(ms)` while `src/game/platform/ability-text.ts` exports `secs(ticks)`. Same name, different units. Rename the local one to `secsFromMs`. Test: `describeAbilityLine` gives "Cooldown 0.6 s." for `cooldownMs: 600`.
