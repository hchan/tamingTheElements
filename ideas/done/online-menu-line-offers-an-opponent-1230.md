---
status: done
added: 2026-12-30
priority: low
class: bug
---
# The Online menu line says only "a friend"

The main menu described Online as "One match against a friend over the internet", but the screen's first button is
Find an opponent, which pairs the player with anyone searching. Help already said both.

## Outcome

The line reads "Find an opponent or play a friend online". Test: `src/ui/screens/main-menu-words.test.ts` (fails on the old line).
