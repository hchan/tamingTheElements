---
status: done
added: 2026-12-10
priority: low
---

# Dark trap AI rules: wiring test in ArcadeTactics

Twin of [ai-gnarl-match-test](ai-gnarl-match-test.md) and [ai-shell-chime-match-tests](ai-shell-chime-match-tests.md), WP `ai-trap-rules-wiring-test`.
`src/core/agents/scripted-ai/arcade-trap-rules-wiring.test.ts` spies each `<x>PlantWanted` export (shell, lava, maw, slime, leech, urchin,
flutter, tusks, devil; the flags are consts ScriptedAI cannot reach) in a stepped Arcade duel. Forced true: arcade.ts calls it with the owner hero
and the tactics issue a plant command. Default (dark): it is called with the owner hero and never answers true.
Mutation check: commenting out the lava call line in arcade.ts fails both lava tests (`expected 0 to be greater than 0`).
Gaps: the default case proves "off", not that the live rule would plant (each rule's own test covers that); only the call line, not call arguments beyond the hero, is pinned;
the spy is vitest-namespace specific (an ES module binding that is not rewritten would not be intercepted).
