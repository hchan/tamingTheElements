---
slug: skip-fixme-reason-guard
status: done
added: 2026-12-13
---
# skip/fixme reason guard

tests/repo/no-focused-tests.test.ts now flags `test.fixme(` and a conditional `test.skip(cond)` with no reason argument. The four reasonless skips in tests/visual/ability-audit.spec.ts got reasons; tests/e2e was clean.
