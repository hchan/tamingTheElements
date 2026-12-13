---
status: done
priority: medium
added: 2026-12-10
---

# ff=summons demo hook

A dev/test-only UI flag `?ff=summons` (src/game/platform/flags.ts). In the Arena dev demo, with the Arcade ruleset on, it sets the sim flag `withSummons`, so a headless run of `/?ff=arenaDemo,arcade,summons&hero=fiara&seed=N` plants the Ember Moth (drawn by `paintEmberMoth`). Spread kept inline in src/game/scenes/Arena.ts. No sim change, no SIM_VERSION bump, nothing for Versus, Tour, Online or production. Follow-up from ember-moth-trap-painter; the screenshot spec is a later slice.
