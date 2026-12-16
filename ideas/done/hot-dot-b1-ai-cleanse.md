---
status: done
added: 2026-12-15
priority: medium
---
# hot-dot-b1-ai-cleanse
Slice B1 of hot-dot-abilities: the scripted Arcade AI cleanses bleed (2+ stacks) and static (while hurt).
Observation gains selfBleed and selfStatic (withOverTime only); cleanseSensible extended; no RNG draw.
Bleed and static flags stay off, so goldens, hashes and balance are unchanged; no SIM_VERSION bump.
Test: src/core/agents/scripted-ai/ot-ai.test.ts.
