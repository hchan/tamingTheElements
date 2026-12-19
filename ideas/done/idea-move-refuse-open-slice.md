---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# idea:move refuses done with an OPEN slice

`pnpm idea:move <slug> done` exits non-zero, naming file and line, when the idea still has a `- OPEN slice` bullet; `--force` overrides. The pattern is one exported constant (`OPEN_SLICE` in tools/ci/idea-move.ts) shared with tests/repo/done-ideas-no-open-slice.test.ts.

Closed 2026-12-19: shipped in c75de95fe
