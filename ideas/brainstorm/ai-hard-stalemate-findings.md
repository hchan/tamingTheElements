---
status: idea
added: 2026-11-29
sim: yes (AI change in src/core/agents/scripted-ai/arcade.ts) | size: small | blocked-by: night NOT PUSHED (no sim change until it is pushed)
priority: medium
---

# Hard AI stalemate: diagnosis (nykra vs vortigal edge dither)

Diagnosis of the polish-backlog item "Hard AI stalemates". Read-only on src/core; nothing changed in the sim.

## Measurement (2026-11-29, headless, one run at a time)

- `pnpm sim:match --tournament --roster full --seeds 8 --agents scripted,scripted --ruleset arcade --ai-level 5` (2208 matches, 24 races): the only pairing with stalemates is **nykra vs vortigal, 4 of 8 seeds** (ko 4, stalemate 4, timeout 0). The released 12 at 4 seeds: 0 stalemates.
- The four seeds (`pnpm exec tsx tools/sim/stalemate-probe.ts --find <tournament.json> --ai-level 5`): 3149153258 (nykra is team 0; ends tick 3074), 3986495513 (7954), 372467515 (6762), 1779470881 (1636), the last three with vortigal as team 0. All four are **clinch** class: centre gap 98-105 px, quiet 1500 ticks.
- Hard here is `--ai-level 5`. The same run at `--ai-level 4` gives the identical result: only nykra vs vortigal, ko 4, stalemate 4 (the older pinned level-4 cases in `tests/repo/arcade-stale-seeds.test.ts` are other pairings and pass).

## Trace of seed 1779470881 (vortigal team 0, nykra team 1)

- HP last changes at tick 136. Both abilities are off cooldown from tick 306 on (cooldown deadlines 306 and 185). Nobody casts for the remaining 1500 ticks.
- Same row (y 242 vs 246). Nykra box 88 wide at x 755-761, Vortigal box 120 wide at x 844-849: the edges are 0 +- 6 px apart (centre gap 104 = half widths 44 + 60, exactly touching).
- Commands, tick by tick (600-640): each agent alternates `4` (left) and `8` (right) every one to two ticks, never ATTACK, never guard, dash, charge or super. The two oscillate in antiphase around the touching distance (x moves +-7 px).

## Cause hypothesis

In `src/core/agents/scripted-ai/arcade.ts` (about lines 296-300) Hard runs, for a free hero with no threat:

```
if (this.level >= AI_HARD && a.oppStun === 0 && a.oppRooted === 0) {
  const apart = stepApart(self, opp, arcadePlayfield());
  if (apart !== 0) return (cmd & ~MOVE) | apart;   // early return
}
```

1. When the boxes overlap by even a few px, `stepApart` returns a move away and **returns early**. Next tick the gap is positive, the normal walk-in (`toward`) closes it, the boxes overlap again: a one-tick limit cycle at the contact edge (both heroes do it, in antiphase).
2. The early return sits **before** the stage-3 block (`if (stale3 && ...)`: super, Charge, trap, dash) and before the attack decision gets another chance, so the escalating anti-stalemate stages (400/800/1100 ticks, `ARCADE_AI_STALE_TICKS` ...) never act while overlapped. Easy and Normal use a separate `stale` step-apart that also drops ATTACK, but they are not on this path.
3. At the touching distance neither melee box (Hoof Crash 70x50, Stoop 90x60 with lunge) is placed to connect as the attack gate sees it, so ATTACK is never set. Not verified which gate (box overlap test, footsies, or the facing rule) withholds it; step 1 and 2 are measured, step 3 is inferred.

Two large melee bodies (88 and 120 px) make the overlap boundary wide enough to hit; the nykra/vortigal width sum is why only this pairing shows up.

## Proposed fix (sim: yes, needs SIM_VERSION bump and golden/baseline re-record with a stated reason)

Any one of:

- Make `stepApart` hysteretic: once Hard stepped apart, hold for N ticks (or until a gap of one hit-box width) before the walk-in resumes, so a hit can land at the cleared distance.
- Move the Hard `stepApart` block **after** the `stale3` block (or skip it when `stale2`), so the stale escalation (Charge, super, dash) can break the loop.
- Add Hard to the `stale` step-apart branch that clears ATTACK for the move tick only, not the following ones.

The first is the most local. Check with `pnpm sim:match --tournament --roster full --seeds 8 --ai-level 5 --ruleset arcade` (nykra-vortigal stalemate 4 -> 0), `tests/repo/arcade-stale-seeds.test.ts`, `pnpm balance:compare` (Arcade Hard rows move), and fun gates.

## Test

Added (test only, no src/core edit): `tests/repo/ai-hard-stalemate-edge-dither.test.ts`, two `it.fails` cases (seeds 1779470881, 3149153258; aiLevel 5) asserting `endReason` is `ko`. When the sim fix lands, change `it.fails` to `it` (same file) and move the seeds into `tests/fixtures/ai/hard-stalemate-seeds.json` style if wanted. No `KNOWN-BUG:` tag is used because `tests/repo/parity.test.ts` ties that tag to legacy docs.

## Follow-up

- Re-run ai-level 4 and 5 with 16+ seeds once the night is pushed to see whether other pairings stall at lower rates (8 seeds found one pairing).
