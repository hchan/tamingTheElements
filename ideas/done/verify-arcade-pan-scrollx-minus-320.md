---
status: done
added: 2026-11-13
size: S
---
# e2e arcade-pan: camera scrollX is -320 where 0 is expected (3 specs fail on main b09a15d4)

Night verification, `pnpm e2e` on b09a15d4 (also reproduced alone with `--retries=0`, so not flaky):

- `tests/e2e/arcade-pan.spec.ts:67` close fighters at each wall: `expect(left.scrollX).toBeGreaterThanOrEqual(-0.5)` received -320.
- `:98` Classic camera never pans: `toBeCloseTo(0)` received -320.
- `:118` action bar stays fixed while the camera pans: `toBeCloseTo(0)` received -320.

-320 is (1280 - 1920) / 2, i.e. the camera is centred on the 1920 world at zoom 1 instead of being pinned at scroll 0 (even in
Classic, where the camera must not move). Either the camera/viewport changed (ui-polish, hero faces, hint overlay "First blood"
is on screen in the failure snapshot) or the specs read `__TTE__.arena.camera()` against a new viewport size. Last spec edit: c6af3af7.
Needs a bisect over the recent UI merges; the specs are the guard, so do not loosen them before finding the cause.

Also flaky once: `arcade-stage-floors.spec.ts:12` (expected 1, received 0) failed in the full run and passed on isolated rerun.

## Resolution (2026-11-29)

Verified green on main dc42570f0: `pnpm e2e -- tests/e2e/arcade-pan.spec.ts tests/e2e/arcade-stage-floors.spec.ts` = 11 passed, 0 failed (arcade-pan :74, :106, :126 and arcade-stage-floors all pass). Fixed by d94801990 (2026-11-15). e2e ran on: PC (job 20261130-063200-full-8dce1a, full lane) -> exit 0.
