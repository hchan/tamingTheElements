---
status: done
priority: high
added: 2026-12-12
---

# Ban page screenshots inside e2e poll loops

## Problem

On the e2e PC one `page.screenshot` takes about 11 s while rAF stays near 15 ms. A screenshot inside an `expect.poll` callback (directly or through a helper) gets two tries in a 20 s poll and times out (ghost-bar-shot); one inside a render-clock sampling loop skews the sampling (turn-flip-shots). `tests/e2e/move-wings-knees.spec.ts` took six live screenshots in a row and compared them, so on the PC the walk had already moved on between shots.

## Proposed fix

`tests/repo/e2e-no-screenshot-in-poll.test.ts` scans `tests/e2e/**/*.spec.ts` (text scan, no parser: TypeScript 7 has no JS API here) and fails on a `.screenshot(` inside an `expect.poll(` callback, inside a same-file helper that a poll calls, or inside a counted `for` or `while` loop that runs on the render clock (`stepLive`, rAF, `waitForTimeout`, `frames(`). `for...of` case lists and deterministic `arena.step(n)` loops are not samplers. Allow-list entries carry a one-line reason.

Fixed offenders: `move-wings-knees` (samples the drawn pose through the `sheets()` probe, one shot after), `signature-fx` (flag in the loop, shot after it), `weather-particles` (`for...of` over the four kinds). Allow-listed: `damage-number-shot` (manual=1 stepping), `move-backward` (SHOT_DIR-only shots), and the two specs owned by other builders (`turn-flip-shots`, `wall-tuck-shots`) plus `ghost-bar-shot` (fix on branch ghost-bar-shot-settle-timeout, not yet merged); drop those three entries once merged.

## Test

`corepack pnpm exec vitest run tests/repo/e2e-no-screenshot-in-poll.test.ts`. Without the spec fixes it reports move-wings-knees:20/22, signature-fx:32 and weather-particles:42; with the pre-fix ghost-bar-shot it reports the poll helper calls.

## Status

done

Note (2026-12-12): allowlist entries for ghost-bar-shot, turn-flip-shots and wall-tuck-shots dropped; all three pass the scan.
