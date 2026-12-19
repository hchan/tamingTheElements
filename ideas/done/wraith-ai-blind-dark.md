---
status: done
priority: low
added: 2026-12-08
---

# Wraith AI blind to the shimmer (dark)

Slice of [archon-wraith-invisible](../in-progress/archon-wraith-invisible.md): the scripted AI does not see through a translucent foe.

Built dark: `ARCADE_AI_TRANSLUCENT_BLIND_ON = false` in `src/core/agents/scripted-ai/arcade-ai-knobs.ts`, a constructor parameter of `ArcadeTactics` (`translucentBlind`, default the flag). Flag off: behaviour identical to before.

Assumed reading (owner may overrule): when on, the AI makes no aimed attack (primary or secondary, so no Snag throw either) at a foe that is currently translucent (`EntityFlag.translucent`); it still moves, defends, guards and uses supers or charge as before.

Test: `src/core/agents/scripted-ai/arcade-translucent.test.ts`. No SIM_VERSION bump, goldens unchanged.
