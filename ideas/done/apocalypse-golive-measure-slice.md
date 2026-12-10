---
status: done
priority: low
added: 2026-12-08
---

# Apocalypse go-live balance measurement (apocalypse-golive-measure-slice)

Goal: measure only. `APOCALYPSE_ENABLED` temporarily set true (it also gates the AI hook), then `balance:compare` run, then reverted. Flag default stays OFF, nothing retuned.

## Result (2026-12-10): GO on balance

Commands: `pnpm balance:compare --ruleset arcade --roster full` and `--ruleset arcade --team-size 2`, against `tests/fixtures/balance/arcade-full-baseline.json` and `arcade-2v2-baseline.json`, tolerance 5.0pp. Both exit 0.

- 1v1 full roster (24 heroes): range 41.6% (treenoc) to 57.6% (morblass), all inside 40-60%. Largest move vs baseline +0.5pp (zephra); most heroes +0.0pp. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.8% -> 44.9%.
- 2v2 (24 heroes, tag team): largest move -2.2pp (quarrak), +1.1pp max; well inside 5.0pp. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 52.2% -> 52.5%. Note brazgor sits at 60.9% (baseline 60.3%), already over 60% before the flag; not caused by Apocalypse.

Caveat (measurement): moves are tiny everywhere, so the Apocalypse fires rarely in scripted matches (full meter inside the last window, Easy never casts). The measurement shows the flag does not unbalance the roster, not that the move is tuned.

## Still to do before go-live (stays in ideas/brainstorm/apocalypse-core-sim.md)

SIM_VERSION bump, golden re-record, Help text, Super-hold input, cue/view/player-facing word, optional `withApocalypse` ruleset bit for netcode, then flip the flag and re-record the balance baselines with a stated reason.
