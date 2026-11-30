---
status: done
size: S
sim: no
added: 2026-11-30
---

# gate docs-only ignores untracked files; gate rerun treats crashes as flaky

`gate-docs-only.ts` diffs only tracked paths, so a docs commit plus an untracked .ts counts as docs-only and skips the heavy gate.
Include `git ls-files --others --exclude-standard` in the changed set.
`gate-rerun.ts` reruns a lone red even when the output has Unhandled Error, "Errors occurred", a worker crash, or more failed tests than FAIL lines (an incomplete result).
Such output must not be a flaky-rerun candidate. Tests: tests/repo/gate-docs-only.test.ts, tests/repo/gate-rerun.test.ts.
