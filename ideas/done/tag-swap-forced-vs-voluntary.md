---
status: done
added: 2026-11-12
---

Status (2026-11-27 triage): forced/voluntary split in fun-metrics shipped; remaining: harness run to judge AI tag overuse, cooldown, meter cost and bench recovery.
# Tag swaps: split forced from voluntary

Tag-ins: 13.1 a match in 2v2, 23.2 in 3v3; only 9 of 1584 matches have none. `tagIn` also fires on the KO swap. Split them in
`tools/sim/fun-metrics.ts` (entrance flag and a preceding KO) and judge whether the AI overuses tag (cooldown, meter cost) and whether bench
recovery lets teams cycle damage.

Source: [snag-trap-and-team-modes-findings.md](../in-progress/snag-trap-and-team-modes-findings.md).

Progress note 2026-11-20: `tools/sim/fun-metrics.ts` now counts `koTags` (a `tagIn` whose `from` hero had a `died` event this round); `fun-report.ts` prints forced/voluntary; reducer test added. The AI-overuse judgement (cooldown, meter cost, bench recovery) still needs a harness run and is left open.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 2e780c35a shipped the forced vs voluntary metric. Remains: AI-overuse judgement via a harness run.

## Harness result (2026-11-28, measurement)

`pnpm fun:report --ruleset arcade --team-size N --seeds 4 --seed 1` (default sample: 12 pairings, legacy roster, scripted AI default level), raw JSON in the builder's `.scratch/tag-overuse/`. 48 matches each:

| | 2v2 | 3v3 |
|---|---|---|
| rounds | 113 | 123 |
| tags total | 482 (10.0/match) | 963 (20.1/match) |
| forced (KO swap) | 160 (1.42/round) | 376 (3.06/round) |
| voluntary | 322 (6.7/match, 2.85/round) | 587 (12.2/match, 4.77/round) |
| median round | 58.5 s | 66.1 s |
| time-over rate | 0.9% | 1.6% |

Mechanics read from source (not measured): no meter cost exists for a tag; cooldown TAG_COOLDOWN_TICKS = 150 (3 s); bench heal REST_HEAL_PM 3 per REST_HEAL_EVERY 10 ticks (about 15 pm/s); AI tags when its HP is under ARCADE_AI_TAG_BELOW_PM 350 and a bench hero is more than ARCADE_AI_TAG_MARGIN_PM 250 higher.

Judgement: voluntary tags are 67% of all tags in 2v2 and 61% in 3v3, about one every 20 s of round time in 2v2 and one every 14 s in 3v3. That is more than a "retreat when low" tactic needs: with a 3 s cooldown, free of meter cost, and a bench that heals 15 pm/s, teams can rotate damage across the roster (the bench hero heals roughly 300 pm during one 20 s stint). Judged: the AI overuses voluntary tag-in, mostly 3v3. Round length is still inside the bands, so this is a feel issue, not a gate failure. Tuning proposal filed as [tag-overuse-tuning.md](../brainstorm/tag-overuse-tuning.md) (sim: yes, not applied).

Shipped: harness run and judgement 2026-11-28; the forced/voluntary split itself shipped earlier (2e780c35a).
