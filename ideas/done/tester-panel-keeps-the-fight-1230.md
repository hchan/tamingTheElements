---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Tester options used during a fight threw the fight away

## Goal

Opening Tester options from the pause screen or the badge and changing something must leave the fight running.

## Outcome

Full cheat, "Keep cheat progress" and "Turn tester mode off" redrew the page, which during a fight closed it and went back to
the picker. The page is no longer redrawn while a fight's pause screen is on it. Test: `src/game/app/tester-panel-fight.dom.test.ts`.
