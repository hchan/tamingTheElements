---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# coord:show hides red notices older than a newer green PC-gate sha

Problem: coord:show keeps listing red notices that a later green PC-gate sha already superseded, which looks like live red.
Change: drop (or dim) red notices whose sha is older than the newest green PC-gate sha on main.
Files: tools/ci/coord-show.ts, the pc-gate status reader, test.
