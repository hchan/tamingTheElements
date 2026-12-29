---
status: done
added: 2026-12-29
priority: medium
sim: no
---

# balance-3v3-baseline-guard-1229

Goal: guard the 3v3 win rates with a recorded baseline, as 1v1 and 2v2 have, so a later change cannot quietly move them.

## Outcome

`tests/fixtures/balance/arcade-3v3-baseline.json` is recorded (`balance:record --ruleset arcade --team-size 3`, released
roster, 16 seeds, 4416 matches): 44.6 % (Rokcore) to 56.0 % (Quarrak), one stalemate, no timeouts. The record and compare
paths already existed; the default 3v3 seed count went from 8 to 16. No sim code or balance number changed.

Tests: `tests/repo/balance-gate.test.ts` checks the file (parameters, every hero, the 40 to 60 band);
`tests/repo/balance-3v3.test.ts` checks that the compare reads it. Both fail without the file.

Noise (estimate): about 2.6 points standard error per hero, so re-measure a move at 64 seeds before tuning (docs/BALANCE.md
"3v3 re-fit").
