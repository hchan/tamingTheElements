---
status: done
added: 2026-11-27
priority: medium
---

# Wall hold is switched off by the staleness gate (durrok)

MEASUREMENT (v121 wall-pin probe, level 4, 16 seeds, idle P1): the Hard AI melee wall hold is gated off by `view.tick - hpChangeAt >= ARCADE_AI_STALE_TICKS` (400 ticks) in `arcade.ts` (about line 453). Near-wall ticks 1070, of which 232 stale; durrok's overlap ticks 196, of which 170 (87%) stale. Durrok never damages an idle pinned P1, so hp never changes and the hold turns off after 8 s; while hp changes the hold works (26 overlap ticks of 838).

Fix options: fix the staleness gate, or exempt the wall hold from it. Needs the sim flow and a SIM_VERSION 123 or later (121 is the allowance, 122 is reserved). Probably a probe artefact of an idle P1, so also check against a live opponent first.

## 2026-11-27 live check

Status stays `idea`. A live-opponent check (13 to 55 wall hits per match, 14 of 16 KO) showed the earlier hit as a probe artefact of the idle P1. It was not measured per stale tick. Fiara seeds 1 and 2 are unchecked.

## Builder note 2026-12-01

Checked, not moved. The fix needs a sim change: SIM_VERSION is already 124, and the stale checks sit in `arcade-movement.ts` and `arcade.ts`. The 2026-11-27 live-opponent check suggests an idle-P1 artefact. Fiara seeds 1 and 2 are still unchecked. Status stays idea.

## Closed 2026-12-10

Done by ideas/done/wall-hold-stale-gate-durrok-slice.md (commit 13c1fef2b): melee wall hold outlives the 8 s gate, bounded at 1200 ticks. Remaining Fiara seed check is tracked there.
