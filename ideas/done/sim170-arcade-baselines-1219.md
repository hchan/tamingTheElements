---
status: done
added: 2026-12-19
priority: high
---

# SIM 170 Arcade baselines (1219)

Determinism review Major on 161f3aa3f: the static go-live (SIM_VERSION 170) says the Arcade baselines change on purpose, but none were re-recorded.
Re-record the four (arcade, arcade-2v2, arcade-full, arcade-hard) with `balance:record`, report Zephra and pax deltas 169 to 170.

## Outcome (2026-12-19)

All four were re-recorded on SIM_VERSION 170, using `balance:record` (arcade, arcade-2v2, arcade-full, arcade-hard). Win-rate deltas from 169 to 170 (measured):

| Baseline | pax | zephra | Largest other shift |
| --- | --- | --- | --- |
| arcade / arcade-full | 0.427 to 0.416 | 0.534 to 0.526 | cyclonius 1.9 pp |
| arcade-2v2 | 0.522 to 0.549 | 0.592 to 0.587 | nykra 6.5 pp, ouroth 3.3 pp |
| arcade-hard | 0.848 to 0.851 | n/a | cyclonius 3.3 pp |

The 2v2 nykra shift (6.5 pp) is the largest. It goes to the balance owner of M10c as a watch item. The version.ts 170 note stands, because every baseline changed.
