---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The common e2e boots load once more when a code file is lost to a network change on the first load

## Goal

Now and then the PC network changes while a page loads, one code file is lost and the spec fails. Three specs are protected
(idea flaky-canvas-fits-test-1229). Give the other common boots the same single reload, in one shared place. Also look at the
one flake of the full run on 17e91d7: `tests/e2e/arcade-tag-rest.spec.ts` 3v3, `page.goto` timeout on `about:blank`.

## Outcome

### Lost code files

`retryFirstLoad` (`tests/e2e/support/transient-nav.ts`) wraps the first `goto` of a page that is still on `about:blank`. It loads
once more, through `about:blank`, only when a document, script or style request was lost to one of the three transient network
errors. Any other loss fails at `goto` and names the file. It is armed by `collectErrors`, `seedViaGameMaster`, `gotoReady` and
the shared fixture, so no spec was edited for it. No timeout was raised and no assertion removed.

Coverage, counted from the source: 184 of 191 spec files are armed (7 through the fixture, 177 through the shared helpers); 315
`test(` calls are armed and 66 are not. Not armed: tests that call a bare `page.goto` without those helpers, and these seven
files with their own listeners: element-marks, fx-hurl-hoof-visibility, fx-map-sprites, fx-rake-colour, procedural-fx-shots,
sprite-sheets-fixture, sprite-sheets.

Test: `tests/repo/e2e-first-load-retry.test.ts` (8 cases, 7 of them fail on the old code).

### The about:blank flake

The first attempt of the full run (job raw-20261229-083706-full-2613b9) failed only at `page.goto('about:blank')` in
`beforeEach`, 30 s, after a test whose arena page was still open. In the retry's traces the same step took 22.0 s and 20.6 s with
PC load1 about 36-40 on 12 cores. So leaving a live arena was very slow on a loaded PC. Why the unload takes that long is not
shown. It is not a lost code file.

Change: `freshPage` (`tests/e2e/support/fresh-page.ts`) closes the page and opens another in the same context. Used by
`arcade-tag-rest.spec.ts` (now with its own context), the 3v3 half of the Arcade touch button test in `arcade.spec.ts`, and the
second frame of the water ring case in `status-ring.spec.ts`. `damaged-save.spec.ts` leaves a menu, not an arena: unchanged.
Test: `tests/repo/e2e-no-arena-about-blank.test.ts` lists the allowed uses of `goto('about:blank')` (fails on the old specs).

### Browser proof (PC)

`arcade-tag-rest.spec.ts --repeat-each=5`, 1 worker, about load1 10:

| Code | Job | Result | 1v1 / swap / 3v3 mean |
| --- | --- | --- | --- |
| before (599f0ed845) | raw-20261229-101512-short-747ca0 | 15/15, 3m32s | 5.2 / 13.7 / 18.1 s |
| after (aed3e38a75) | raw-20261229-101604-short-8fac6b | 15/15, 3m25s | 4.7 / 12.7 / 18.0 s |

The hang did not show before the change, so these runs do not prove it is fixed, and the 3v3 test is no faster at this load.

Eight specs on aed3e38a75 (smoke, help-controls, parity/golden-paths, arena-smoke, dropped-code-file, loading-splash-shot,
arcade, status-ring): 31/31, job raw-20261229-101957-short-bd734b. No load was repeated in it.

The water ring case is skipped by the rotation on 2026-12-29, so it ran once with a temporary, uncommitted `RING_DAY = 0`
(`--allow-dirty`, job raw-20261229-102212-short-609df6): 1/1 passed. The router marks such a run exit 99, not proof for HEAD.

### Still unproven

- The flake was not reproduced, so `freshPage` is a fix for the likely cause only.
- No browser run lost a code file, so the reload itself is proven by the repo test alone.
- A code file asked for after the first load (after Fight) is left to the product's own `retryLoad`.

## Files

- `tests/e2e/support/transient-nav.ts`
- `tests/e2e/support/test.ts`
- `tests/e2e/support/arena-demo.ts`
- `tests/e2e/support/fresh-page.ts`
- `tests/e2e/parity/helpers.ts`
- `tests/e2e/arcade-tag-rest.spec.ts`
- `tests/e2e/arcade.spec.ts`
- `tests/e2e/status-ring.spec.ts`
- `tests/repo/e2e-first-load-retry.test.ts`
- `tests/repo/e2e-no-arena-about-blank.test.ts`
- `tests/repo/e2e-canvas-fits-boot.test.ts`
- `docs/TESTING.md`
