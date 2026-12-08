---
status: done
added: 2026-11-13
---

# Marvel vs Capcom style character select, with abilities explained

Owner idea (2026-11-13): the main menu's character choice is a drop-down, which is ugly. Replace it with an MvC-style select, and show each hero's abilities and WHAT they do when selecting.

## Sketch

- Portrait grid of all 12 heroes grouped by element (water, air, fire, earth), cursor with keyboard, gamepad, touch and mouse; P1 and P2 cursors for Versus.
- Focused hero shows a large portrait (grim-graded hero art), name, element, and stats (life, speed, size).
- Ability panel: each ability with icon, name, key and a one-line plain description (damage, cooldown, what it does to the foe, e.g. Snag roots, trap, weather), generated from the character data so it cannot drift.
- Confirm/lock-in animation and sound; random pick; works at 800x450 and with 48 px touch targets.
- Player-facing words: no Classic/Arcade/ruleset/Capture. Related: [[mvc-3v3-select-and-regen]].

## Progress (2026-11-13)

Done: `src/ui/screens/hero-info.ts` (descriptions from data), `hero-panel.ts` (grid and panel), Versus and Play pickers use them, visually hidden selects kept for tests. Not done: size stat (needs `data/size` exported from the menu barrel), lock-in animation and sound, random pick, online-versus selects.

## Progress (2026-11-20)

Done: the hero panel now has a Size stat (`1x`, `1.5x`, `0.7x`) from `data/size` (`sizeOfSlug`, `SIZE_ONE` exported from both core barrels; `sizeWord` in hero-info.ts, tested). Still not done: lock-in animation and sound, random pick, online-versus selects.

Status: grid, ability panel and Size stat shipped; remaining: lock-in animation and sound, random pick, online-versus selects. (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): ef59aef8a shipped the grid, ability panel and Size stat. Remains: lock-in animation and sound, random pick, online-versus selects.
