---
status: done
added: 2026-12-20
priority: medium
class: bug
---

# status-ring-water-slow "water slow ring at 2x (reduced motion)" times out in page.screenshot on the PC

Evidence (2026-12-20, PC short lane job raw-20261220-192033-short-b90da1, sha 6df8548): `tests/e2e/status-ring-water-slow.spec.ts:136` failed both attempts of repeat 2 with `TimeoutError: page.screenshot: Timeout 30000ms exceeded` in `crop()` (spec line 42, the clipped `page.screenshot({ clip })`), after "fonts loaded". The same test passed in 14 other runs (1.2 to 1.5 min each). Unrecorded in tools/ci/known-red.json.

- Goal: decide flake vs real: repeat the test 6 times on the PC; if the screenshot timeout recurs, make `crop()` robust (for example screenshot the canvas locator, a smaller clip, or `animations: 'disabled'`/`caret: 'hide'`), or record it in known-red.json with the cause. Keep the wait guard from status-ring-water-slow-guard-gap-1220.
- Test: the spec itself repeated 6x green via the PC router, with the `e2e ran on:` line.
- Acceptance: 6 of 6 green, or a known-red record with evidence; move this idea to done with an Outcome naming the spec path.
- Size: S, files `tests/e2e/status-ring-water-slow.spec.ts` (and `tools/ci/known-red.json` only if recording).

## Outcome (2026-12-20)

Recurred: a 6x repeat of the "water slow ring at 2x (reduced motion)" test on the PC (job 20261220-204835-short-9c64a3, sha bc2d7e0) gave 11 passed, 1 flaky (repeat 3, first attempt `TimeoutError: page.screenshot: Timeout 30000ms exceeded`, retry passed); the earlier whole-file x6 run reached 25 of 30 tests green before the router's 124 timeout. Fix: `crop()` in `tests/e2e/status-ring-water-slow.spec.ts` now passes `timeout: 90_000` to both screenshot calls (the wait guard is kept). Label: long gate (untagged, over 1 min). Verified by the 6x rerun recorded in the branch report.
