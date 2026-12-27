---
status: done
added: 2026-11-12
sim: yes (counter-swap on block; SIM_VERSION bump) | size: medium | blocked-by: mvc-assist-sim-chain
priority: medium
---

# Variable counter

Source of the idea: Marvel vs Capcom 2. Counter-swap out of block pressure by spending meter to bring in a partner with a hit. A defensive tag option that makes Guard pressure riskier.

Progress: dark slice landed 2026-12-10 (src/core/data/arcade-counter-swap.ts: COUNTER_SWAP_ENABLED=false, COUNTER_SWAP_COST=2 bars ESTIMATE, counterSwapAllowed). Design: the only tag that ignores isFree for block-stun; respects TAG_COOLDOWN_TICKS; the entrance attack runs as a hit. Sim wiring, SIM_VERSION bump and the FUN-DESIGN entry are still open.

Progress: sim wiring landed dark 2026-12-10 (counter-swap-sim-wiring-dark): swapAllowed/swapSystem take an optional trailing flag defaulting to COUNTER_SWAP_ENABLED; block-stunned tag with meter spends COUNTER_SWAP_COST and clears the block. No SIM bump, goldens unchanged. Open: flag go-live (SIM_VERSION bump, goldens), view/HUD, AI, balance.

Progress: AI use landed dark 2026-12-10 (counter-swap-ai-dark): src/core/agents/scripted-ai/arcade-counter-swap.ts, ARCADE_AI_COUNTER_SWAP_ON=false, optional ArcadeView.selfBlockStun; Normal and Hard only. No SIM bump, goldens unchanged.

Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): the open list ("go-live, view/HUD, AI, balance") is stale on AI (dark, done 2026-12-10) and balance: the measure is NO-GO (f1e69ae60, counter-swap-balance-measure-1223): 2v2 ishimi -5.4pp (borderline, small samples), 1v1 unchanged, `COUNTER_SWAP_ENABLED` still false. Real next slice: re-measure 2v2 with more seeds on both main and the flags (the measure suggests the ishimi 2v2 baseline may be stale), then view/HUD, then go-live (SIM_VERSION bump, goldens). Also owed from that measure: set the two docs/design/dark-flags.md Verdict cells to "NO-GO (2v2 ishimi -5.4 pp), see counter-swap-balance-measure-1223" (the file was held then).

Progress 2026-12-25: measured again with 64 seeds in 2v2: GO, largest change zephra +4.0 pp, ishimi -2.8 pp ([counter-swap-remeasure-1225](../done/counter-swap-remeasure-1225.md)). This replaces the NO-GO above. Next: view/HUD, then go-live (SIM_VERSION bump, goldens, 2v2 baseline), after the partner assist go-live.

Progress 2026-12-26: NO-GO when on together with the partner assist and the Guard feint (2v2 brazgor -5.1 pp over two seed bases, [team-moves-together-measure-1226](../done/team-moves-together-measure-1226.md)). The flags stay off; no go-live this year.

## Outcome

**Declined 2026-12-27. Built with its AI rule, but switched off (`COUNTER_SWAP_ENABLED = false`).**

On its own it passed at 64 seeds in 2v2 (largest change zephra +4.0 pp). Together with the partner assist and the Guard feint it did not: brazgor -5.1 pp over two seed bases, past the 5.0 pp bar ([team-moves-together-measure-1226](../done/team-moves-together-measure-1226.md)). The partner assist is the one that went live (SIM_VERSION 183), so this one stays off.

To pick it up again: measure 2v2 on top of the live assist, and only on GO add the HUD cue and flip the flags with a SIM_VERSION bump, goldens and the 2v2 baseline.
