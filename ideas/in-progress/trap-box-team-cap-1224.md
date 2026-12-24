---
status: in-progress
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# trap-box-team-cap-1224

Goal: four presentation fixes found by [mote-swarm-prelive-play-check-1224](../done/mote-swarm-prelive-play-check-1224.md). No sim, golden, baseline or flag change.

1. In a 2v2 the team's traps share one cap. When the partner's traps use it up, the trap box says "full" but is not greyed out and the press does nothing and says nothing.
2. A Cleanse that scatters an enemy Mote Swarm says "You cleansed, nothing was on you."
3. A scattered or expired Mote Swarm vanishes with no effect.
4. The Mote Swarm arming label is hard to read over other overlays.

Files: `src/game/hud/`, `src/game/scenes/`, `src/game/input/keyboard-agent.ts`, `src/game/a11y/announcer.ts`, `src/game/fx/`.

Test: unit tests beside each file (written first), plus one throwaway PC browser run for screenshots.

Acceptance: a full trap box is greyed and a press on it is refused in words (all trap kinds, 1v1, 2v2, both local players); the Cleanse line says what it did; the two swarm endings look different and honour reduced motion; the label reads over an overlay.
