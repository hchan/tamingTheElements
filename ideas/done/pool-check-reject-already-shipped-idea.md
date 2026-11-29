---
status: done
added: 2026-11-29
sim: no
size: S
---

# pool:check: exit 10 when the idea's work is already on main

Two builders (cpu-slot dedupe, mq-add eslint precheck) found their idea already shipped (commits e00aec03c, 5ccccd9c0) and only moved the idea file. Make `pool:check --claim` and `--next` detect an idea whose slug or title matches a done idea or a merged WP id, and return exit 10. Test in tests/repo/pool-check.test.ts.
