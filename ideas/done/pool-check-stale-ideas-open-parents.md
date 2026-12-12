---
status: done
added: 2026-12-12
priority: medium
sim: no
---

# pool:check stale-ideas must skip open parents

`pool:check --next` reports `stale-ideas: <slug> (merged, run idea:move <slug> done)` whenever a merge subject ends in `(<slug>)`. An audit-slice merge named after its parent (archon-special-piece-behaviours) therefore flags a parent that is still open: ideas/done slice notes and docs/design/* link to `brainstorm/<slug>.md` as the parent with remaining work. Skip an idea as stale when it is linked as `brainstorm/<slug>.md` from ideas/done/* or docs/design/*, or when its own file has an unchecked `- [ ]` item. Pure function plus unit test.

Result: `isOpenParent` (tools/ci/pool-open-parent.ts) now gates the `--next` stale-ideas check; test in tests/repo/pool-open-parent.test.ts.
