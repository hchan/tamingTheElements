---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Hand-mutation probe of tests/repo/helpers

Modules with a sibling test: contrast, walk-files, scratch-root, fake-sha. Not probed: repo-root, sha256-file (a single pinned-value test already), hook-root and git-fixture (no pure logic), src/testing (no pure parsers or formatters). Cases added to tests/repo/repo-helpers-mutation-probes.test.ts.

| Module | Mutation | Before | Test added |
|---|---|---|---|
| contrast | `0.055` to `0.05` | red | no |
| contrast | sort `y - x` to `x - y` | red | no |
| contrast | `0.03928` to `0.04` | green, equivalent (no 0-255 integer channel lies between) | no |
| contrast | `s <= 0.03928` to `<` | green, equivalent (no integer channel hits the boundary) | no |
| contrast | gamma `2.4` to `2.2` | green | yes (mid grey) |
| contrast | `12.92` to `12.9` | green | yes (dark channel) |
| walk-files | `endsWith` to `includes` | green | yes (`a.ts.bak`) |
| walk-files | directory recursion disabled | green | yes (nested tree) |
| scratch-root | drop `mkdirSync` | green | yes (cwd without .scratch) |
| fake-sha | length 40 to 39 | red | no |

All five added cases went red with their mutation and are green without it.
