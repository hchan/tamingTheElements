---
status: idea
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
