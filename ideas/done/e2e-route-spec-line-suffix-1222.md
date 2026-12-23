---
status: done
added: 2026-12-22
size: S
priority: low
sim: no
class: bug
---

# e2e router rejects `spec.ts:LINE` with exit 98

Found by e2e-pause-perf-classify-1221: `pnpm e2e -- tests/e2e/pause-menu.spec.ts:39` exits 98, so builders fall back to `-g <title>`. Playwright accepts `file:line`; the router's spec check should too.

Acceptance: a tests/repo test where the router args parser accepts `tests/e2e/x.spec.ts:39` (fails on old main), and docs/TESTING.md mentions the form.

## Outcome

The router accepts `file:line[:col]` and passes it to Playwright unchanged; a missing file still exits 98. Test: tests/repo/e2e-route-spec-line.test.ts. Docs: docs/TESTING.md exit-code list.
