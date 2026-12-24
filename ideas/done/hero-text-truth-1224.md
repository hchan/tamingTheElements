---
status: done
added: 2026-12-24
size: M
priority: medium
sim: no
class: bug
---

# Player-facing move text must be true

Goal: every sentence a player reads about what a move does is true in the game as it ships today, for the 24 released heroes: ability names and descriptions, supers, passives and quirks, common moves, weather, status effects and the Help numbers. Fix the text, never the sim; a sim that looks wrong is recorded here as a finding.

Not in scope: trap and Mote Swarm words (mote-swarm-words-1224), Orbs and magic words.

## Outcome

32 false or missing statements were found and the text was fixed for each; no sim or data value changed. Tests, each comparing the words with the data or with a headless match: `src/ui/screens/help-words-truth.dom.test.ts`, `src/ui/screens/hero-facts.dom.test.ts`, `src/ui/screens/ability-lessons-truth.test.ts`, `src/ui/screens/wiki.dom.test.ts`, `src/ui/screens/help-controls-truth.test.ts`.

## Findings (the sim may be the wrong side; not changed)

- Ice Shock ignores a translucent foe (`src/core/sim/systems/melee.ts`, KNOWN-BUGS row ice-shock-ignores-translucent).
- Steal Health tests the caster's translucency, not the victim's (`src/core/sim/systems/melee.ts`, KNOWN-BUGS row steal-health-translucent).
- Fireball damage never reaches its cap (KNOWN-BUGS row fireball-damage-cap-typo).
