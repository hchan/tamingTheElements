---
status: done
added: 2026-12-23
priority: high
sim: no
class: process
---

# Nightly important count dropped 199 to 197

`nightly:status` at 52f2ba7 warns "specs may be missing". Find which 2 tests
disappeared and why; make the warning explain legitimate drops or fix a real loss.

## Outcome

Legit drop, no spec lost. The important file set is identical at 4607d32 and 52f2ba7 (65 files, `tsx tools/ci/e2e-nightly-set.ts important`); `playwright test --list` went 199 to 197 because the arcade-super trim merged three tests into one:
"Arcade with reduced motion: no slide or punch-in, but the dim, band and name stay" and "Arcade: the super adds no window or document listeners (the arena teardown count is unchanged)" were folded into "Arcade: a super dims the arena, ... reduced motion keeps the information; no listeners added" (e2e-30min-trim-arcade-super-1222).
The nightly:status warning now names the in-spec-trim cause and the `--list` diff recipe; pinned in tests/repo/nightly-status.test.ts ("warns when fewer specs ran than the previous run"), which fails on the old text.
