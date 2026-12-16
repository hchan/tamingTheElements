---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Fix owed-runs command regex tail

tools/ci/e2e-owed-runs.ts CMD used `\S+` for the spec, which swallowed a closing backtick or `;`. Now `[^\s`;]+`; tests/repo/e2e-owed-runs.test.ts has a case with the exact line shape (red before the fix, green after).
