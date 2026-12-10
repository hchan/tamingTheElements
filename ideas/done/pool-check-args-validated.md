---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# pool-check args validated

parseArgs accepts `--sim yse` / bare `--sim` / `--sim --claim` silently; `--disk --want -3` or `2.5` lets maxLaunch go negative. Reject bad --sim (usage, exit 2) and add a want helper in pool-disk.ts.
