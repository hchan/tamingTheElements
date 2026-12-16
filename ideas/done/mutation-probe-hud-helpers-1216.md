---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of grab-tip, banner-clear, input-history, hint-style and bar-groups

22 one-line mutations applied by hand (perl), only the sibling test run, then reverted by `git checkout -- <file>`. 12 survivors got cases in src/game/hud/hud-helpers-2-mutation-probes.test.ts that go red with the mutation. No real bugs found; input-history had no survivors. One equivalent survivor left: bar-groups wrap `x + size > LOGICAL_W` to `>=` (only differs on an exact fit to 1280 px, not reachable with the fixed slot sizes).

| Module | Mutation (first run green) | Test added |
|---|---|---|
| grab-tip | Math.round to Math.floor | 100.6 px reads 101 |
| banner-clear | ease 0.25 to 0.3; snap 0.01 to 0.02; SLACK 12 to 11; bottom edge `>` to `>=` | exact edge cases and ease values |
| hint-style | strokeThickness 3 to 4; DOM padding 8px to 9px | exact values |
| bar-groups | GROUP_GAP + 1; BAR_Y + 1 to + 2; top - 2 to - 3; weather case dropped; header w + 1 | exact layout, groupOf kinds |
