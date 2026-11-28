---
status: in-progress
added: 2026-11-12
sim: yes (AI; goldens/balance) | size: big | blocked-by: WP 39 traps for AI trap use; one AI agent at a time
---

# Smarter and more varied AI

After 38a2295 the Arcade AI is smarter but Hard 1v1 stalemates. Ideas: personality per hero, reading the player's habits, difficulty ladder for World Tour, teach AI traps once WP 39 lands.

## Follow-up (2026-11-16)

Add: a smarter CPU opponent with selectable difficulty levels. AI changes alter goldens and balance; one agent at a time. Size M. GPU-suitable: no. Owner-gated: no.

Status: Arcade personalities and levels exist (a2b848e5); remaining: habit reading, World Tour difficulty ladder, AI trap use; goldens-affecting (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

## Measurement 2026-11-28 (ai-tuning-more, step 1; no sim edits)

Command: `pnpm sim:match --agents scripted,scripted --seeds 20 --ruleset arcade --ai-level L` (sides swap on odd seeds). Measurements, 20 matches each:

| pairing | ai-level | A wins / B wins / draws | mean ticks | ko / timeout / stalemate |
|---|---|---|---|---|
| fiara vs curomo | 1 | 5 / 15 / 0 | 10537 | 20 / 0 / 0 |
| fiara vs curomo | 3 | 0 / 20 / 0 | 3200 | 20 / 0 / 0 |
| fiara vs curomo | 5 | 0 / 20 / 0 | 2679 | 20 / 0 / 0 |
| fiara vs curomo, --no-traps | 5 | 0 / 20 / 0 | 2895 | 20 / 0 / 0 |
| fiara mirror | 1 | 3 / 4 / 13 | 10939 | 20 / 0 / 0 |
| fiara mirror | 3 | 11 / 9 / 0 | 6024 | 20 / 0 / 0 |
| fiara mirror | 5 | 14 / 6 / 0 | 4868 | 20 / 0 / 0 |

Findings:
1. The 2026-11-12 "Hard 1v1 stalemates" problem is gone: 0 stalemates and 0 timeouts in all 140 matches; Hard (5) is about 2x faster than Easy (1) in mirrors.
2. Trap use already exists (arcade-ai-trap.ts); `--no-traps` barely moves fiara vs curomo (2679 to 2895 ticks), so traps are not what decides it. Remove "teach AI traps" from the remaining list.
3. fiara vs curomo is a 0-20 sweep at levels 3 and 5 even with sides swapped: the AI cannot rescue a bad matchup, so the difficulty ladder is dominated by hero choice. A World Tour ladder should pair by hero strength, not only by level.
4. Easy mirror: 13 of 20 matches end as draws although all 20 end by KO (apparently double KOs or equal-HP finishes); worth confirming it is not a scoring artefact. Estimate, not measured further.
5. Hard mirror shows 70% for the same hero (CI 48-86%, n=20): too few seeds to call side bias; needs 100+ seeds.

Ranked sim-changing proposals (all alter goldens/balance; one agent at a time, needs a separate WP):
1. World Tour difficulty ladder: per-stage level plus handicap by hero strength (data-only in game layer if possible, no core change).
2. Habit reading: track the player's last N defence choices and bias the parry/dodge/guard plan against the most common one (core AI, goldens).
3. Easy draw rate: check the double-KO tie rule, then tune the Easy knobs (ARCADE_AI_KNOBS row 0).
4. Per-hero personality override (RUSHDOWN/ZONER/TURTLE are per style today, not per hero).
Next measurement step: 100-seed mirrors per level and a --style tournament to see per-personality win rates.
