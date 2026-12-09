---
status: done
added: 2026-12-08
priority: low
---

# Record pairingWindow(Infinity) behaviour in the docs

After pairing-scale-non-finite, `pairingWindow` treats any non-finite wait (NaN and Infinity) as 0, so Infinity now returns PAIR_BASE_WINDOW instead of the capped maximum.
Done: the line is in ideas/done/pairing-scale-non-finite.md (no matchmaking doc exists). The pin test is src/game/app/hidden-mmr.test.ts line 68.
