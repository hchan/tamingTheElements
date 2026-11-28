# Round pacing

`tools/sim/round-pacing.ts` is a read-only measurement: it runs seeded scripted-AI Arcade matches through the existing
harness (`tools/sim/run-match.ts`) and prints JSON. It changes nothing in `src/core`.

Run: `tsx tools/sim/round-pacing.ts [--seeds 6] [--seed 1] [--a <race> --b <race>] [--ai-level 3]` (no package script).

Output: per match `roundLengths` (ticks from the first fight tick to the first KO-phase tick), `koGaps` (ticks from the first
KO-phase tick to the next round's first fight tick, so it includes the KO slow-mo, round end and intro), and overall
`medianRoundLength` and `medianKoToNextRound`. Ticks are `W.tick` units (50 per second). The phase constants are in
`src/core/data/arcade.ts` (`ROUND_INTRO_TICKS`, `KO_PHASE_TICKS`, `ROUND_END_TICKS`), so the KO gap is mostly a fixed sum of
those; the median round length is the number that varies with the heroes and the AI.

Test: `tests/sim/round-pacing.test.ts`.
