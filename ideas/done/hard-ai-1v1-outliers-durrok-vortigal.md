---
status: done
added: 2026-12-22
size: M
priority: medium
sim: yes
blocked-by: none
class: balance
---

# Hard AI 1v1 outliers: durrok and vortigal below 25 percent

Parent: [hard-ai-spread](../done/hard-ai-spread.md). After the A2 ease (SIM_VERSION 172), Arcade 1v1 Hard (`--ai-level 5`, full roster, 16 seeds, sets 1001 and 2001; measurement): durrok 19.6 / 21.5 (avg 20.6), vortigal 23.9 / 21.7 (avg 22.8), nykra 28.0 / 25.8 (avg 26.9). Top is echo 72.1 and pax 67.4. 1v1 sd 12.26, 2v2 sd 10.97 (2v2 range 30.3 treenoc to 69.3 umbrel, nobody outside 25-75).

Goal: find why the Hard AI plays durrok and vortigal poorly in 1v1 (kit-specific ability use in the scripted AI, not hero stats; compare Normal usage with `tools/sim/ability-usage.ts`), narrow it with the smallest AI change, bump SIM_VERSION, re-record goldens and the Hard baseline with a stated reason.

Acceptance: re-measure with the same command; 1v1 sd drops, durrok and vortigal move inside 25-75, no hero leaves 25-75 who was inside.

## Outcome (2026-12-22, SIM_VERSION 173)

Cause: Hard keeps hit boxes apart (step-apart, `wallHold`), and the lunge abilities (tusk-gore 180 px, stoop 200 px) mapped to kit kind `none`, so they were almost never pressed. Fix: new kit kind `lunge` (`kitKindOf`: melee with `lungePx > 0`, only tusk-gore and stoop; skitter stays `hop`) and `lungeLane` in `arcade-kit.ts`; Hard presses the lunge when the edge gap is 50-200 px and the foe is within 50 px of the lane, clearing the move bits. Easy/Normal unchanged. Test: `src/core/agents/scripted-ai/arcade-kit.test.ts` ("lunge press"). Goldens changed only in the simVersion header; Arcade Hard baseline re-recorded.

Measurement (Arcade 1v1 Hard, full roster, 16 seeds; before = sets 1001 / 2001, after = same sets):

| hero | before 1001 / 2001 (avg) | after 1001 / 2001 (avg) |
|---|---|---|
| durrok | 19.6 / 21.5 (20.6) | 30.2 / 30.7 (30.5) |
| vortigal | 23.9 / 21.7 (22.8) | 39.9 / 37.8 (38.8) |
| nykra | 28.0 / 25.8 (26.9) | 27.4 / 26.4 (26.9) |
| echo | top, 72.1 avg | 73.9 / 69.3 (71.6) |

1v1 sd 12.26 -> 10.33 / 9.80 (avg 9.91); min 26.9 nykra, max 71.6 echo, nobody outside 25-75. 2v2 check (same sets): sd 10.97 -> 10.23 / 9.20 (avg 9.59), range 32.8 nykra to 67.8 umbrel. `balance:compare --ruleset arcade --roster full` (Normal): baseline file untouched, deltas within +-1.3pp (kindrel +1.3, fiara -0.8; unverified whether pre-existing drift, the change is Hard-gated). MIN stayed 50 (nykra did not fall below 25).
