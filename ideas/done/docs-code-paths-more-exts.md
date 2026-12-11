---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# docs-code-paths: cover more file extensions

tests/repo/docs-code-paths.test.ts only checks doc references ending in ts, md, json, sh, mjs. Extend to mts, cjs, tsx, py, txt, yml; fix stale doc paths found.
