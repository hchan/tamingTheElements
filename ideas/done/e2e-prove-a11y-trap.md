---
status: done
added: 2026-12-15
priority: medium
---

# Prove the a11y-trap spec on the PC after its names were loosened

Commit fa5ce55b9 widened the accepted trap names in `tests/e2e/a11y-trap.spec.ts` (regex built from `TRAP_NAMES` and `SIGNATURE_TRAP_TEXT`) with no PC proof recorded.

Result: green on the PC, no spec change needed. The alternation is a fixed list of real trap names (base kinds plus each hero's signature trap), not a wildcard, so it stays meaningful.

- Run 1: `pnpm e2e -- tests/e2e/a11y-trap.spec.ts`, 1 passed.
  e2e ran on: PC (queue job raw-20261215-232752-short-98c3d2, short lane, sha 1b0d13d = snapshot of HEAD 492a6f9, 2026-12-15T16:25-08:00) -> exit 0
- Run 2 reused run 1's job (router dedupes by tree), so it is not independent.
- Run 3: `pnpm e2e:flake --repeat 2 tests/e2e/a11y-trap.spec.ts`, Playwright reported 2 passed; the flake wrapper then failed to fetch its JSON report (exit 2, tooling, not the spec).
  e2e ran on: PC (queue job raw-20261216-002537-short-77b4f8, short lane, sha 23dfb16 = snapshot of HEAD 492a6f9, 2026-12-15T16:31-08:00) -> exit 2
