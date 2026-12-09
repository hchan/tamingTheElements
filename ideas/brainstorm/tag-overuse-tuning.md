---
status: idea
added: 2026-11-28
sim: yes
priority: medium
---

# Tag overuse tuning (proposal, not applied)

Measurement ([tag-swap-forced-vs-voluntary.md](../done/tag-swap-forced-vs-voluntary.md)): voluntary tags are 2.85 a round in 2v2 and 4.77 in 3v3 (6.7 and 12.2 a match), 61-67% of all tag-ins. No meter cost, 3 s cooldown, bench heals about 15 pm/s.

Proposal, to be A/B measured with `pnpm fun:report` (same seeds) and `balance:compare` before adopting; changes SIM_VERSION and goldens if the sim side is touched:

1. AI side first (no sim change to rules, but scripted-AI replays change): lower `ARCADE_AI_TAG_BELOW_PM` 350 to 250 and raise `ARCADE_AI_TAG_MARGIN_PM` 250 to 350, so the AI tags only when badly hurt and the bench is clearly healthier.
2. If the human game also needs it: `TAG_COOLDOWN_TICKS` 150 to 250 (the Classic value), and/or a small hyper-meter cost per voluntary tag (KO swaps stay free).
3. Optionally cut `REST_HEAL_PM` 3 to 2 so rotating cannot out-heal damage.

Target: voluntary tags about 1.5 a round in 2v2 and about 2.5 in 3v3, round median stays inside the report bands (2v2 45-90 s). Not applied.
