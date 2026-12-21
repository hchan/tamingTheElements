---
status: done
added: 2026-12-20
priority: high
class: process
---
# e2e 30-min plan, wave 1 integration branch (e2e-30min-integ-1220)

Integration branch for wave 1 of the plan to bring the nightly important e2e tier to 15-30 min:
T1 smoke-tag detection (smoke files 27 to 9), T2 trace on first retry only, T4 demotion and splitting of screenshot-heavy P1 specs.

## Outcome

Merged T1, T2 and T4. The page-error ratchet (tests/repo/e2e-page-errors.test.ts) now follows local `support/` helper imports,
because the split specs collect page errors inside tests/e2e/support helpers. The important tier still needs a measured
re-run on the PC (wave 2).
