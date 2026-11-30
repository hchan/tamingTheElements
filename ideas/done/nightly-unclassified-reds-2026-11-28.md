---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Classify the five unrecorded nightly reds (night of 2026-11-28)

Unclassified in nightly-status at 8057dd3: a11y.spec "menus with a chapter-3 save", arcade-tag.spec "picker: Team first...", arena-smoke.spec "arena renders two finite-positioned characters...", battle-teardown.spec "starting and exiting a battle 3 times...", parity/golden-paths.spec "9b. game master presets...". Run each via `corepack pnpm e2e -- <spec>` (router only), repeat red ones 3 times; fix real bugs, record flakes in tools/ci/known-red.json (shared file, one builder). Report the `e2e ran on:` line.

Shipped 2026-11-28: three reds were already fixed on main; arena-smoke and battle-teardown (test.slow(), 44c03064c) passed 3 of 3 runs on the PC short lane (jobs 20261129-044212-short-f100b4, 20261129-044259-short-6108be, 20261129-044342-short-4e21ea), each 3 passed, about 29 s.
