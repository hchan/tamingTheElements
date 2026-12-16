---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 8

Scope: 15 src/core/agents test files (agent-snapshot, agent-state, agent-state-rng, agents, observation-assist, arcade-ai-pure, apocalypse, bench-heal(+match), chime(+match), counter-swap, devil(+match), evasion) not in passes 1 to 6. Most were already tight; three tightenings.

| file | fix |
|---|---|
| agent-state.test.ts | non-number field cases pin the message, not only TypeError |
| agent-state-rng.test.ts | saved stream carries the seed and side, not just non-null |
| arcade-devil-match.test.ts | the plant match is deterministic (same plant tick on a replay) |

Proved red by mutation: save() seed forced to 0 and the stateNumber message changed. The devil change is a tightening, not proved red. Tried `first.cmds.length === END - CUT` in agent-snapshot: red, because the ScriptedAI match ends early (860 of 1100), so it was dropped. agent-state-rng.test.ts duplicates the stateRecord/stateNumber cases of agent-state.test.ts.
