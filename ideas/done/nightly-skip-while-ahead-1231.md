---
status: done
added: 2026-12-31
priority: high
class: bug
size: S
sim: no
---
# The 23:00 full e2e skips while main is ahead of the already-tested PC green

On 2026-12-30 the 23:00 submit logged `skip, 375f20b already tested` with main 29 commits ahead: within the 30-commit limit,
so the stale-target fallback did not apply, and the PC gate is frozen overnight, so no newer green could appear.

## Files

- `tools/ci/nightly-e2e.ts`
- `tests/repo/nightly-submit-stale-target-guard.test.ts`
- `tests/repo/nightly-target.test.ts`
- `ideas/done/nightly-skip-while-ahead-1231.md`

## Outcome

Inside the nightly window an already-tested green falls back to main's tip (with precheck) when the tip differs.
Test: `tests/repo/nightly-submit-stale-target-guard.test.ts`.

Follow-up: `tests/repo/nightly-target.test.ts` pinned a UTC time that is inside the window on CI (UTC) and failed the deploy;
it now uses local 22:15. Run nightly tests with `TZ=UTC` too when changing window logic.
