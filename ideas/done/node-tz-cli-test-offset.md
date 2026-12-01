---
status: done
added: 2026-12-01
sim: no
size: S
---

# node-tz-cli-test-offset

## Problem

tests/repo/nightly-diagnose.test.ts CLI cases (lines about 238-239) compare against `nightKey(new Date())` with offset 0, while the tool now uses the OS local offset (see node-tz-offset-vs-os, which covers the tools, not this test). Near the 02:00 slot, or in a non-UTC zone, the two disagree and the test fails or flakes.

## Proposed fix

Inject the offset into the CLI test: pass the same `localOffsetMin` (env or arg the tool reads) to the CLI and to `nightKey`, or compute the expectation from the tool's own offset source.

## Test

Run the CLI test with TZ set to America/Vancouver and Pacific/Auckland and a pinned clock around 01:59 and 02:01; it must pass in all, and fail on main today in at least one.

## Done

`tools/ci/nightly-diagnose.ts` exports `offsetFromEnv(env, os)`: the CLI reads `TTE_LOCAL_OFFSET_MIN` (integer minutes, test-only), else the OS offset. The CLI tests set it to 0 so they match `nightKey(new Date())`. A pinned-clock test (Node 01:30) shows offset 0 and the OS offset (60) give different nights.
