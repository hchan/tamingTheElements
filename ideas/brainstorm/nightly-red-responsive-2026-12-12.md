---
status: idea
added: 2026-12-12
priority: high
sim: no
---

# Nightly red: responsive spec at 1366x768

Nightly full e2e at 078f5c6 failed `tests/e2e/responsive.spec.ts:111`, title "viewport 1366x768 > menu, help, garrison and battle fit the viewport" (`expect(received).toEqual(expected)`, deep equality; not known-red).
Rerun: `pnpm e2e -- tests/e2e/responsive.spec.ts --repeat-each 3`.
