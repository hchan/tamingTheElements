---
status: done
added: 2026-11-12
priority: medium
---

# Tornado deals 0 damage and the AI never converts it

From docs/ABILITY-AUDIT.md finding 3. Tornado is 0.0% of damage in every run (Classic and Arcade): a 60-tick stun (heavy) whose value is the Wind Cone follow-up. Teach the Arcade AI (src/core/agents/scripted-ai) to fire Wind Cone and Charge into a stunned target, or give Tornado a small hit. Measure with the Cyclonius pairings. See ai-tuning-more.

## Closed 2026-12-09 (not needed for release)

Opus plan found the audit stale: Tornado's base damage is 0 by design and the conversion is counted as Wind Cone damage, so the 0.0% cannot move. The general stunned-foe follow-up shipped in `arcade-ai-combo-chaining` (SIM 43) and already covers Tornado. Cyclonius is .584 in 1v1 and .505 in 2v2 at v126 (inside the .40-.60 band); a buff would worsen the melee-vs-ranged cross the release gate needs. Possible post-release follow-up: skip the Tornado press while the foe is stun-immune (AI change, needs a SIM_VERSION bump). Reopen by moving back to ideas/brainstorm/.
