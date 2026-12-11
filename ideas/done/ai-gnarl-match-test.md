---
status: done
added: 2026-12-10
priority: low
---

# Treenoc Gnarlroot AI kite: match-level flag-on test

Twin of [treenoc-gnarl-ai-kite](treenoc-gnarl-ai-kite.md), closing its "no match-level flag-on test" gap.
`src/core/agents/scripted-ai/arcade-gnarl-match.test.ts` plants a sapling in a stepped Treenoc vs Fiara Arcade duel and drives
`gnarlKiteDir` each tick with both flags passed (ScriptedAI cannot reach them: `ARCADE_AI_GNARL_ON` is a const). Flags on: Treenoc walks back
to the sapling (distance shrinks by over 100 px); either flag off: no command, no movement.
Gap found, left alone: `inTrapRecovery` assumes `TRAP_COOLDOWN_TICKS` (500), Gnarlroot's cooldown is 700, so the planter cannot walk for about 214 ticks after planting;
the test clears `trapReadyAt` after planting. Fix this before the kite goes live.
