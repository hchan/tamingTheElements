---
status: done
sim: yes
priority: medium
added: 2026-12-10
---

# Echo chime: AI plant rule

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md). Behind `ARCADE_AI_CHIME_ON = false` in src/core/agents/scripted-ai/arcade-chime.ts: `chimePlantWanted` (modelled on `tusksPlantWanted`) plants when both flags are on, hero is CHIME_OWNER, no own Gust is live, the foe is not guarding and stands in a closing band. One line in the plant chain in arcade.ts. Flags off: behaviour identical, no SIM_VERSION bump.
