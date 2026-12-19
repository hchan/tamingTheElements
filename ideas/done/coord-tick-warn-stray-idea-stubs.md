---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# coord:tick warns about stray untracked idea files in main

Untracked TODO-only stubs that builders wrote into the main checkout's `ideas/brainstorm/` keep the
ideas-no-todo-body and ideas-no-done-twin guard tests red locally. `pnpm coord:tick` now prints one
`WARN stray untracked idea files in main` line (up to 5 names) when `git status --porcelain -- ideas/`
shows untracked files. Warn only; nothing is deleted. Helper: `tools/ci/coord-tick-stray.ts`; test:
`tests/repo/coord-tick-stray.test.ts`.

Closed 2026-12-19: shipped in 495433c04
