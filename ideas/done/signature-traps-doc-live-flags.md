---
status: done
added: 2026-12-12
priority: high
---

# Signature traps doc: Grave Tusks and Ashen Maw are live

Docs only, non-sim. `docs/design/signature-traps.md` line 12 says Grave Tusks is dark (`GRAVE_TUSKS_ENABLED = false`) but `src/core/data/arcade-traps.ts:92` is true (live since SIM_VERSION 161). Line 59 says the Ashen Maw slot 3 is dark; it is live (SIM_VERSION 162, `ARCADE_AI_MAW_ON = true`). Line 3 status should say five of twelve are live (Ember Flutter, Bloat Slime, Grave Tusks, Ashen Maw, Rime Urchin); Brine Leech, Lava Crack, Resonance Chime, Stone Shell, Dust Devil stay dark. Read flag values, do not import src/core.

test: existing tests/repo docs-code-paths, links, doc-anchors stay green.
acceptance: `git grep -n 'GRAVE_TUSKS_ENABLED = false' -- docs` is empty; every *_ENABLED named matches arcade-traps.ts.
