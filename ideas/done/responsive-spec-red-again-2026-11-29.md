---
status: done
added: 2026-11-29
sim: no
size: small
---

# responsive.spec "menu, help, garrison and battle fit the viewport" red again

Nightly full run at c4cabb0 (2026-11-29) failed it, unrecorded. ideas/done/responsive-spec-flaky-under-load added a `toPass` retry on the canvas rect on 2026-11-28, so a different assertion or step probably fails now (help or garrison panel, not the canvas).

Work: run `pnpm e2e -- responsive` (router picks the machine), read the failing assertion in the raw report, fix the wait or the layout. If it only fails in the full run, record it in known-red (coordinator) with this file as the idea. Verify with repeat runs before and after.

Files: tests/e2e/responsive.spec.ts (and the screen CSS only if a real overflow).

## Progress (2026-11-29)

`pnpm e2e -- responsive` (PC, job 20261129-091648-full-94163c, main 459ecf388): the 8 "menu, help, garrison and battle fit the viewport" cases fail deterministically at the help step, `expect(links.length).toBe(6)` (received 7). Cause: `c0731cd68` (mount-sf-training-panel) added the Training link to HELP_LINKS in src/ui/screens/help.ts. Not load-related, not the canvas rect, not a layout overflow; the 8 canvas cases pass. The count assertion is being changed by the responsive-spec-help-links-count builder, so this idea makes no spec edit; close it once that lands and the spec is green.

## Findings (2026-11-29, verification builder, main ca33a7733)

Not fixed: still red. `pnpm e2e -- tests/e2e/responsive.spec.ts tests/e2e/weather-d5-help.spec.ts` x3, all exit 1, each 18 passed, 1 failed (weather-d5-help green; the count assertion of 6 vs 7 no longer fails, the earlier cause is gone).

Failing test (identical in all 3 runs, also on retry): `responsive.spec.ts:106` viewport 800x600 > "menu, help, garrison and battle fit the viewport" > "help page links stay compact (QA r87 P3) and inside the viewport".
Error at responsive.spec.ts:134: `expect(l.x).toBeGreaterThanOrEqual(0)`, received -3.15625 (a help link starts 3.16 px left of the viewport at 800x600; likely the 7th Training link wrapping or overflowing the help link row, a real layout overflow in src/ui/screens/help.ts / its CSS, not load).

Machine lines:
- e2e ran on: PC (job 20261129-104151-short-f1e95f, short lane) -> exit 1
- e2e ran on: PC (job 20261129-104520-short-d071b3, short lane) -> exit 1
- e2e ran on: PC (job 20261129-104854-full-4d0c2a, full lane) -> exit 1

Next: fix the help link row layout at 800x600 (CSS), then rerun. tools/ci/known-red.json has no entry for these specs.

## Done (2026-11-29, verification builder, main 83427a9ed)

The Help link fix (4 columns below 1000px) is on main. `pnpm e2e -- tests/e2e/responsive.spec.ts` x3, all 18 passed, 0 failed (including responsive.spec.ts:86 at 1280x720, which did not repeat its earlier red):

- e2e ran on: PC (job 20261129-114755-short-5789f3, short lane) -> exit 0
- e2e ran on: PC (job 20261129-115159-full-ab7ea3, full lane) -> exit 0
- e2e ran on: PC (job 20261129-120416-full-1e82f2, full lane) -> exit 0

Real-game screenshot (headless Chromium 800x600, Help): link chips are a 4-column grid (4 + 3), each 187x44 px at x = 8, 207, 406, 605, all inside the viewport, tap height 44. Verdict: the 4-column layout is good. A separate defect seen in the same shot (the "Jump to" chip row is clipped on the left) is filed as ideas/brainstorm/help-jump-chips-clipped-800x600.md.
