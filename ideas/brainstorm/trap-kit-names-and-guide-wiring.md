---
status: idea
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
