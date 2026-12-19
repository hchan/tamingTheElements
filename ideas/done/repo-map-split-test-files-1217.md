---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# REPO-MAP: 2026-12-17 test split files

The fx test row in docs/REPO-MAP.md lists test files one by one, so it now names `cc-view-status.test.ts`,
`trap-paint-moth.test.ts` and the two testkits. The Arcade Versus and replay viewer splits are not added:
the doc lists no sibling tests of those individually (`arcade-versus*.dom.test.ts`, `replay-viewer*.dom.test.ts`
are absent), so adding only the new ones would be inconsistent. No test extension: a sibling-coverage check
would fail on the many already unlisted tests.

Result (2026-12-17): fixed on main by e308ccbf3, pinned by tests/repo/repo-map.test.ts
