---
status: done
added: 2026-12-17
priority: low
sim: no
size: S
---

# Reviewer agent prompts drifted from the repo

`a11y-ux-reviewer.md` ran only `--project core src/ui`, which excludes `*.dom.test.ts` (about 86 DOM tests never ran); add `--project dom src/ui`. Agent prompts still guarded `tools/*.pl` (removed in 6092cbb33) and bare `war/WEB-INF/user.properties` (war/ left the tree 2026-11-10); reword to the `legacy-crafty-1.0` tag and `.oracle/`, keep the never-read-or-print-credentials rule. Pinned by `tests/repo/agent-prompts-drift.test.ts`.

Closed 2026-12-19: shipped in eb3647f81
