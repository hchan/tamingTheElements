---
status: done
added: 2026-12-11
sim: no
size: S
priority: low
---

# pool:check --next skips slugs already done

`pool:check --next` keeps returning `resolve-e2e-connection-holding-front`, whose work is in ideas/done (`e2e-connection-holding-front*.md`). `--next` should skip a slug whose idea is in `done/`, or whose WP id already appears in a merge subject on main.

Test: a fixture with a done idea and a matching merge subject; `--next` must not return it.

## Done 2026-12-12

Ready.md path of `--next` now needs a real open idea file: `hasOwnOpenIdea` (pool-check-next.ts) rejects a slug with no brainstorm/in-progress file of its own or one in done/. Test in tests/repo/pool-next.test.ts.
