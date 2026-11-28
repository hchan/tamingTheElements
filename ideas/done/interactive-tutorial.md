---
status: done
added: 2026-11-19
shipped: 2026-11-28: Practice lessons (#tutorial route, src/game/app/tutorial*.ts), tutorialDone in localStorage (tutorial-setting.ts), Escape back to Help (leaveOnEscape), Melee reach ring (4d212d885, 98b20d234), Done chip on Help Practice (6fc2ec4fd). Per-hero lessons tracked in ideas/in-progress/per-hero-ability-tutorials.md.
---

# Interactive how-to-play (Practice)

Owner wants Help to teach by doing: click action 1 and see it hit a dummy, see the special, highlight the icon to push, then weather, cleanse, guard, element advantage (fire beats air, air beats earth, earth beats water, water beats fire) and terrain patch effects (water heals 1 HP/s, fire x2 damage, earth rock blocks non-earth heroes and projectiles, air x2 speed).

## What shipped

- Slice 1 and 2: lessons on the `#tutorial` route, entered from the Help "Practice" button.
- Completion persists (`tutorialDone`, localStorage) and Help shows a Done chip on Practice.
- Escape returns from the lesson to Help (tested).
- Melee lesson requests the reach ring on the dummy.
- Per-hero lessons moved to [per-hero-ability-tutorials](../in-progress/per-hero-ability-tutorials.md).
