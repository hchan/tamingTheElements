---
status: done
added: 2026-12-16
Sim: no
priority: medium
---

# Record the axe moderate counts

`tests/e2e/fixtures/axe-moderate.json` is `{}` (the PC queue stayed busy over 20 min, job cancelled). Run `corepack pnpm e2e -- tests/e2e/a11y.spec.ts` through the router, copy the `axe-moderate "<screen>": N [rule ids]` console lines into the fixture. Until a screen is recorded the ratchet only prints a hint for it.
