---
status: idea
added: 2026-12-08
priority: low
---

# Record pairingWindow(Infinity) behaviour in the docs

After pairing-scale-non-finite, `pairingWindow` treats any non-finite wait (NaN and Infinity) as 0, so Infinity now returns PAIR_BASE_WINDOW instead of the capped maximum.
The only record is ideas/done/pairing-scale-non-finite.md, which names NaN only; `git grep pairingWindow docs` finds no doc. Add the Infinity line to that note (or the matchmaking doc if one exists).
The pin test already exists: src/game/app/hidden-mmr.test.ts line 68 (`pairingWindow(Infinity)` is PAIR_BASE_WINDOW); no new test needed.
Acceptance: the behaviour is written down next to the NaN rule.
