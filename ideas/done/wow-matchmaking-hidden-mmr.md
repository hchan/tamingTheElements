---
status: done
added: 2026-11-12
---

# Hidden skill rating

Source of the idea: World of Warcraft arena PvP. Matchmake on a hidden rating separate from the visible rank, so a win against a stronger team gains more. Also useful for AI difficulty that adapts to the player.

## Progress (2026-11-29)

First non-sim slice built: `src/game/app/hidden-mmr.ts` (+ test). Hidden rating with a games count, provisional then settled K, update-on-result (reuses `expectedScore` from rating-elo.ts), pairing distance and a wait-widening pairing window with `canPair`. Not wired to any queue, storage or UI; AI difficulty adaptation not started.
Next: persist the hidden rating (never reset by seasons), feed it to lobby pairing, then AI difficulty.
