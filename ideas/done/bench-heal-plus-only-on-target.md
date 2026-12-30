---
status: done
added: 2026-12-30
priority: medium
class: bug
---

# Bench heal plus only on the hero the heal goes to

In 3 a side both living bench chips wore the heal plus, though the sim heals only the first living bench hero (`partnerId`).
The second chip advertised a heal it would never get, and a hurt second hero with a full first one had nothing to gain.

## Outcome

`HudPortraits.drawHealPip` draws the plus only on the first living bench chip. View only, no src/core change.
Test: `src/game/hud/bench-heal-target.test.ts`. Seen in a real 3 a side fight at 1280x720 on the PC: the plus is on the first bench hero (the chip nearest the Tag pill) only.
