---
status: in-progress
added: 2026-11-15
sim: yes (new guard action; SIM_VERSION bump; goldens/balance) | size: medium | blocked-by: design pass; hard-corner-release.md
---

# MvC pushblock / corner escape

A cornered, guarding player has no escape beyond a dash. Consider a Marvel-style pushblock (a guard-time shove that opens space) or a reversal that swaps sides. Needs a design pass: it interacts with Guard, Dash and the corner pushback of WALL-2.

WALL-3 note: the Hard-only wallHold gives no corner escape; see hard-corner-release.md.

## Findings (2026-11-28, measurement only, no sim edits)

Measured with `pnpm ai:wallpin` (idle P1 vs Hard AI, 36 matches, 3 foes x 2 attackers x 6 seeds; the wall time is an idle player's, not a guarding one). Measurement, not estimate:
- 22 of 36 matches reached a side wall; atWall 38.4% of the match (60.6% within 48 px); longest pin (`maxStuck`) 14.3 s, mean 5.5 s; 35 of 36 ended in KO, median 44.6 s.
- Pins concentrate on rushdown pairs (sindarosa v rokcore: maxStuck 14.3 s, swallowed knockback up to 5441 px). Corner pushback and wallHold keep overlap at 3.7%, so the gap is no longer overlap but the lack of any player verb out of the pin.
- The probe has no guarding or dashing P1, so "no escape beyond a dash" is read from the rules, not measured: guard blocks at 250 pm chip with 8 ticks block-stun and the light knockback (swallowed at a wall, so WALL-2 gives the attacker a lunge away: a block already opens some space); dash is 12 ticks at 3x speed, invulnerable on ticks 2..7, 30 tick cooldown, 6 recovery (`src/core/data/arcade.ts`). A dash along the wall is the only exit; on cooldown the player has nothing.

## Ranked proposal (2-4 need src/core: SIM_VERSION bump, goldens, balance baselines; not done here)

1. Measure first (tools only): extend `tools/sim/wall-pin-probe.ts` with a P1 that guards, and one that guards and dashes when ready, to get time-to-escape and chip taken. Decides whether 2-4 are needed.
2. Pushblock: guard pressed during block-stun at a wall (cost: a fixed guard meter share, e.g. GUARD_MAX/4) shoves the attacker via the existing `setLunge` by about CORNER_PUSH_RANGE_PX / 2, about 10 ticks recovery for both. Smallest change, reuses WALL-2 plumbing; Arcade only; no effect on supers.
3. Cooldown-free wall dash: waive DASH_COOLDOWN_TICKS once per pin when within 48 px of a wall and hit in the last 30 ticks. Cheap, but changes dash balance.
4. Side-swap reversal (MvC style, costs a meter bar, invulnerable): highest design and render cost; last.

Interactions to test: guard drain and break (45 tick stun), parry lock (20 ticks), `wallHold` skipping on guard commands, the x+y corner case in hard-corner-release.md.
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
