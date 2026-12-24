---
status: done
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

## Outcome

1. The trap box is greyed when the team cap is full, and a press is refused by the same line other presses use, seen and spoken. The cap comes from sim data. Tests: `src/game/app/trap-cap-shown.test.ts`, `src/game/scenes/swap-feedback.dom.test.ts`, `src/game/scenes/arena-input.test.ts`, `src/game/input/keyboard-agent.test.ts`.
2. The Cleanse line now says the Mote Swarm was scattered. Test: `src/game/app/mote-swarm-words-on.test.ts`.
3. A scattered swarm throws tumbling splinters outward; a faded one sinks as ash. Reduced motion holds a still pose. Tests: `src/game/fx/mote-swarm-end.test.ts`, `src/game/scenes/arena-tick-pipeline.test.ts`, `src/game/scenes/arena-lazy-views.test.ts`.
4. The arming label has a dark backing and draws above the swarm. Test: `src/game/fx/trap-view.test.ts`.

Screenshots (PC run, builder worktree `.scratch/shots/`, not committed): `2v2-box-full.png`, `2v2-refusal-line.png`, `swarm-arming-plain.png`, `swarm-arming-label.png` (over the foe and its target ring), `swarm-scattered.png`, `swarm-faded.png`.

Left as is: a press while only cooling, on an Earth patch or too close to another trap stays silent; other traps' arming words are unchanged.
