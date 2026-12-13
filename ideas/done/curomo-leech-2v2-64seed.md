---
status: done
added: 2026-12-10
---
# Curomo Brine Leech 2v2 64-seed on/off measurement

Confirms the 8-seed 2v2 check of [signature-slot3-curomo](signature-slot3-curomo.md) (Curomo +5.4pp) on 64 seeds. Measurement only: no retune, no baseline re-record, no SIM bump. Same method as [gnarl-kite-2v2-64seed-followup](gnarl-kite-2v2-64seed-followup.md).

Method (measurement, 2026-12-10): Arcade 2v2 (`--ruleset arcade --team-size 2 --seeds-2v2 64`, 17664 matches per run, released 24-hero set), `--record --baseline` into scratch files. Two copies of src plus tools in `.scratch/on` and `.scratch/off`; only `BRINE_LEECH_ENABLED` and `ARCADE_AI_LEECH_ON` differ (true vs false). `git diff main -- src` is empty.

Result (win rate off -> on, pp delta):
- Curomo 52.1 -> 50.8 (-1.3). The 8-seed +5.4pp was noise; with leeches on, Curomo is slightly lower, not higher.
- Largest moves: kindrel +1.8, curomo -1.3, glimmaw +1.1, lavax -1.1, abyssor +1.0, zephra -1.0, wispera -0.8, quarrak -0.7, sindarosa +0.7, ouroth +0.6.
- Heroes beyond 5pp: none (max absolute move 1.8pp).
- Stalemates 0 -> 0, timeouts 0 -> 0 (of 17664).

Verdict: GO against the 5pp gate. No retune needed. Enabling is a design call.
