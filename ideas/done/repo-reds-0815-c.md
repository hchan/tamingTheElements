---
status: done
added: 2026-12-02
sim: no
size: S
---
# repo-reds-0815-c

## Problem
tests/repo/builder-result-missing-gate-log.test.ts sees a stray warning in output; tests/repo/git-fixture-identity.test.ts flags gate-miss-callers-checked.test.ts for unguarded git fixtures.

## Proposed fix
Make the builder-result test hermetic (or drop the warning in that path); give the gate-miss test the identity/ceiling settings.

## Test
Both test files pass.
