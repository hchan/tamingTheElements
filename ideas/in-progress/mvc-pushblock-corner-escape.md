---
status: in-progress
added: 2026-11-15
sim: yes (new guard action; SIM_VERSION bump; goldens/balance) | size: medium | blocked-by: design pass; hard-corner-release.md
---

# MvC pushblock / corner escape

A cornered, guarding player has no escape beyond a dash. Consider a Marvel-style pushblock (a guard-time shove that opens space) or a reversal that swaps sides. Needs a design pass: it interacts with Guard, Dash and the corner pushback of WALL-2.

WALL-3 note: the Hard-only wallHold gives no corner escape; see hard-corner-release.md.

## Findings (2026-11-28, scoping pass, no src/core change; main 078ddd9c5, SIM_VERSION 122)

What already exists (read from source, nothing measured):

- Corner pushback (WALL-2, SIM_VERSION 84) is live: `cornerPushback` in `src/core/sim/systems/arcade/knockback.ts`, called from `hit.ts` (~l.160). It runs for GUARDED hits too (`setKnockback` uses the light strength when `guard`), so a guarding victim at a side wall already sends the wall-swallowed travel to a close attacker as a lunge away (`CORNER_PUSH_PM`, `CORNER_PUSH_RANGE_PX`). X axis only; top/bottom is the separate in-progress `corner-pushback-y-walls.md`.
- Guard (`arcade/guard.ts`, constants in `data/arcade.ts` ~l.270-292): block-stun 8 ticks, chip 250 pm, guard meter drains to a guard break (45 ticks stun). Parry window 8 ticks after the press. A cornered guarder therefore has: parry (stuns a melee attacker 20 ticks, the only built-in reversal), dash (invulnerable ticks, 30-tick cooldown), and the passive corner pushback. Nothing spends meter to leave a guard.
- The Hard AI wall gap (`wallHold`, `scripted-ai/arcade-ai-wall.ts`) is an AI-side movement rule, not a sim rule; corners (x and y together) are unhandled (`hard-corner-release.md`).

Gaps and design questions that remain for a design pass:

1. Is there still a problem? Pushback and parry already open space on the x axis. The open evidence is the vertical wall (18% of hits swallow about 52 px, see `corner-pushback-y-walls.md`) and true corner pins; no measured pin duration (ticks a guarder stays within one body width of a corner while the attacker keeps hitting) exists yet.
2. A pushblock needs: a new guard-time action (press while guarding or in block-stun, costs hyper meter or guard meter), a shove impulse via `setKnockback`/`setLunge` on the attacker, and a block-stun cancel. Touches `guard.ts`, `buffer.ts` (a new Press or Cmd combo; Cmd bit space is the constraint), `data/arcade.ts` constants, `version.ts` bump, a SimEventKind for the view cue, and AI (agents must use or ignore it).
3. A side-swap reversal is larger: fighters have no body collision (boxes matter only for hits and hazards), so "swap" is a teleport or dash-through, which conflicts with the Dash invulnerability design.

Cheaper alternatives, no new input: (a) extend `cornerPushback` to y and to a combined corner case (existing follow-up), (b) a dash out of block-stun for meter, reusing the dash press and avoiding a new Cmd bit.

Sim impact of any option: SIM_VERSION bump, golden re-record (`golden:record`) and `balance:record`, Arcade only (Classic hashes unchanged). `cc-*.test.ts` guard cases that assert block-stun need review.

Follow-ups (max 2):

- Measure pin duration in corners (read-only probe like the y-wall measurement: ticks a guarder stays within one body width of a corner while being hit) to decide whether any pushblock is needed. Small, no sim change.
- If the probe shows a real pin: Opus planner for a meter-cost guard dash cancel (option b); files `guard.ts`, `dash.ts`, `data/arcade.ts`, `version.ts`, goldens, balance baselines, `cc-*` guard tests.
