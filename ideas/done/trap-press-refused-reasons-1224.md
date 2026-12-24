---
status: done
priority: medium
added: 2026-12-24
sim: no
class: visual
size: S
---

# trap-press-refused-reasons-1224

Goal: a Trap press the game refuses says why. Today only a full team cap says so ([trap-box-team-cap-1224](../done/trap-box-team-cap-1224.md)); a press while the trap cools down, on an Earth rock or too close to another trap is silent. Rendering side only, no sim change.

Files: `src/game/hud/trap-refusal.ts`, `src/game/scenes/swap-feedback.ts`.

Test: `src/game/scenes/trap-refusal.dom.test.ts` (real sim), plus one throwaway PC browser run for screenshots.

Acceptance: each refusal shows one seen and spoken line; an accepted press says nothing.

## Outcome

A refused press now gets one line, seen, spoken and heard, for either local player: "<name> ready in Ns", "Can't set a trap on rock", "Too close to another trap", or "No room for a trap here" when a rock and another trap are both about (the view does not work out the spot, so it does not guess). The full-cap line is unchanged and still immediate. Tests: `src/game/scenes/trap-refusal.dom.test.ts`.

- The cooldown and spot lines come 10 ticks (0.2 s, plus the online input delay) after the press, as the sim holds a refused press and may still plant it.
- Silent still: a hero who is stunned, dashing or otherwise not free, and a press made 9-10 ticks before the cooldown ends that the sim then drops.
- A hero's own trap is gone before their cooldown ends, so "too close" comes from the other side's trap or a partner's.

Screenshots (PC run, builder worktree `.scratch/shots/`, not committed): `.scratch/shots/trap-refused-2-cooling.png`, `.scratch/shots/trap-refused-3-too-close.png`, `.scratch/shots/trap-refused-4-rock.png`, `.scratch/shots/trap-refused-5-rock-and-trap.png`, `.scratch/shots/trap-refused-6-player-two-cooling.png`, `.scratch/shots/trap-refused-1-accepted.png`.
