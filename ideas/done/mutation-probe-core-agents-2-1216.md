---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of agent and scripted-ai helpers, pass 2

41 one-line mutations applied by a script (string replace, sibling test run, file restored after each) over agent-rng, random-bot, replay-agent, observation-assist and scripted-ai ease, cc, gems, minion, footsies, kit and chime. 20 survived the sibling tests (mutants killed already: minion bounds, cc wasted/swap, tick-mod, kit slot, chime bounds). Cases for them are in src/core/agents/agents-2-mutation-probes.test.ts; all 20 now go red. No production edits; no real bugs found.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| arcade-ai-ease | max to min; step `n` to `n + 1` | flag-off equals fatigueScale and knob rows |
| arcade-ai-cc | downed quick-rise `<=` to `<` | age equals the window presses Dash |
| arcade-gems | arrive `>`/`<` to `>=`/`<=`; threat `<=` to `<` on x and y; tie `<` to `<=` | exact-edge cases, first gem wins a tie |
| arcade-footsies | punish, ranged-in, zone-hold, jitter bounds; toward `>=` to `>` and `dx >= 0` to `> 0` | exact-edge cases, diagonal and overlap |
| arcade-kit | stale `>=` to `>`; omni, heal, hide, hop `<` to `<=` | exact-edge cases via kitUse |
| arcade-chime | reach `<=` to `<` | exit exactly in reach escapes, one tick fewer guards |
| observation-assist | canCall readyIn `=== 0` to `<= 1` | readyIn 1 is not callable |
| agent-rng | load side 1 mapped to 0 | restored side-1 stream continues |
| random-bot | secondary draw `=== 0` to `=== 1` | pinned seed-7 characterization |

Equivalent, no test: footsies `dy >= 0` to `> 0` (unreachable at dy 0), kit cooldown `?? 1` to `?? 0` (index always present). roll and superJump are dark (constants off) and not reachable without a flag seam.
