---
status: done
added: 2026-12-14
sim: no
size: S
priority: medium
---

# Wire the newer trap flags into kit-names and the Guide

Follow-up from trap-flags-core-export (done 2026-12-14): the core now exports the shell and gnarl trap flags and owners, but the UI side of that idea was out of scope for an export-only WP.

Goal: wire the newer trap flags into `kit-names.ts` and patch the Guide so the five newer traps show their names. Player-facing words only (no Classic, Arcade, ruleset or Capture).

Files: kit-names.ts (src/game), the Guide content module, one test.

Test: a unit test that fails without the wiring (each newer trap flag resolves to a name).

Acceptance: pnpm gate:fast; no sim change; no SIM_VERSION bump.

- 2026-12-14 done: most wiring already existed through the view mirror (`platform/signature-view-flags`). `kit-names.ts` now reads the core flags and owners (`STONE_SHELL_ENABLED`, `GNARLROOT_ENABLED`, `CHIME_OWNER`, `SHELL_OWNER`, `DEVIL_OWNER`, `FLUTTER_OWNER`, `GNARL_OWNER`) and exports `NEWER_TRAP_OWNERS`; local owner constants removed. The Guide (`ui/screens/signature-traps.ts`) already shows all five names via `SIGNATURE_TRAP_TEXT`; it still uses the mirror for shell and gnarl because `src/core/menu-index.ts` (src/core, out of scope) does not export those yet. Follow-up filed: trap-guide-menu-index-shell-gnarl.
