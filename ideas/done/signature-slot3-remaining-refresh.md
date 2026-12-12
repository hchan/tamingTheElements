---
status: done
priority: medium
added: 2026-12-12
---

# Refresh the signature slot 3 Remaining lists

The Remaining lines in the ten `signature-slot3-*` files were stale. Each was checked against the repo and got one "Refresh 2026-12-12:" line with links.

Ticked as shipped (dark, flags off): all ten painters hooked in src/game/fx/trap-paint.ts, AI usage rules and match tests, Guide text in `SIGNATURE_TRAP_TEXT`, balance measures (all GO except Echo, NO-GO at +6.2pp, still needing a retune), the echo ring feed.

Stays open: the flag flip with SIM_VERSION bump and goldens (all ten); rokcore and treenoc Help (no shell/gnarl flag in `enabledSignatureHeroes`, blocked by trap-flags-core-export); treenoc "true lingers" memory (src/core/data/arcade-traps.ts, not built); Echo retune.

Files kept in place (ideas/epics/specials-and-cinematics.md links them).
