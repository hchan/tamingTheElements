---
status: idea
added: 2026-11-29
---

# pool:check --next hides ideas whose Files already changed on main

Remainder of the pool-check-next-launchable-only addendum. Parse the `Files:` line of an idea, and hide the idea when `git log` shows a commit since the idea was added touching all listed files. Files: `tools/ci/pool-check-next.ts`, `tools/ci/pool-check.ts`, `tests/repo/pool-next.test.ts`.
