---
status: idea
added: 2026-12-14
sim: no
size: S
priority: low
---

# Export shell and gnarl trap flags from menu-index, drop the view mirror

`src/ui/screens/signature-traps.ts` still reads `STONE_HUSK_VIEW_ENABLED` and `GNARLROOT_VIEW_ENABLED` from `game/platform/signature-view-flags` because `src/core/menu-index.ts` lacks `STONE_SHELL_ENABLED`, `SHELL_OWNER`, `GNARLROOT_ENABLED`, `GNARL_OWNER` (menu-index.test.ts pins it as a subset of index.ts). Add them there, switch the Guide and trap-paint to core, delete the mirror and its repo test.

Test: signature-traps test with shell and gnarl on names Stone Shell and Gnarlroot from core owners.
Acceptance: typecheck, depcruise, no SIM_VERSION bump.
