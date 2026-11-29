---
status: idea
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Classify the five unrecorded nightly reds (night of 2026-11-28)

Unclassified in nightly-status at 8057dd3: a11y.spec "menus with a chapter-3 save", arcade-tag.spec "picker: Team first...", arena-smoke.spec "arena renders two finite-positioned characters...", battle-teardown.spec "starting and exiting a battle 3 times...", parity/golden-paths.spec "9b. game master presets...". Run each via `corepack pnpm e2e -- <spec>` (router only), repeat red ones 3 times; fix real bugs, record flakes in tools/ci/known-red.json (shared file, one builder). Report the `e2e ran on:` line.
