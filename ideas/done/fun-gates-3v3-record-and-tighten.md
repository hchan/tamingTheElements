---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Record a 3v3 fun-gates run and tighten the bands

Problem: tools/ci/fun-gates.json 3v3 bands are copies of the 2v2 bands except round median [55,85] and time-over [0,0.12].
Change: record a 3v3 `pnpm sim:match` run, set the remaining 3v3 bands from it with margin, note the run in the commit.
Files: tools/ci/fun-gates.json, its test. Sim-neutral, tools only.
