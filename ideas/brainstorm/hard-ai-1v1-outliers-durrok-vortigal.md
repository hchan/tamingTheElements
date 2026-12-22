---
status: idea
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
