---
status: done
added: 2026-11-28
sim: yes
priority: medium
---

# Tag overuse tuning

Measurement ([tag-swap-forced-vs-voluntary.md](tag-swap-forced-vs-voluntary.md)): voluntary tags were 2.85 a round in 2v2 and 4.77 in 3v3, 61-67% of all tag-ins (no meter cost, 3 s cooldown, bench heals about 15 pm/s). Proposal: lower the AI tag thresholds (ARCADE_AI_TAG_BELOW_PM 350 to 250, ARCADE_AI_TAG_MARGIN_PM 250 to 350).

## Measured (fun:report arcade, 4 seeds)

Voluntary tags per round fell 3.00 -> 1.95 (2v2) and 4.77 -> 3.29 (3v3) at 250/350, but 2v2 balance:compare failed tolerance in both rounds:

| Round | Constants | 2v2 shifts (pp) |
|---|---|---|
| 1 | 250/350 | nykra +12.5, curomo +10.3, wispera -8.7 |
| 2 | 300/300 | curomo +9.8, glimmaw -8.6, umbrel -8.2 |

Curomo reached 62.5%; morblass already sat at 35-37%. Shipping needs a 2v2 baseline re-record that pushes curomo and nykra past 60%. The 3v3 round median of 69.3 s was already outside the 25-60 s band before the change.

Closed 2026-12-10: attempted, balance band missed, not shipped (post-release if reopened)
