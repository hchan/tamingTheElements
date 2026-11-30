---
status: done
added: 2026-11-29
sim: no
size: small
---

# Nightly status lists 2 of 9 failures

Nightly full run at c4cabb0 (2026-11-29): `counts.failed` is 9 but `failed` and `unrecorded` in nightly-status.json name only 2 specs (responsive, weather-d5-help). The other 7 failed tests are neither named nor judged known-red, so the fix loop cannot target them.

Work: find where the collector builds `failed` (tools/ci/nightly-e2e.ts and its Playwright JSON reader). Likely causes: failures in `describe` hooks, timed-out or interrupted tests, or retries counted once. Make `failed.length` match `counts.failed` (add a catch-all entry per unnamed failure) and add a test with a JSON report holding such cases.

Files: tools/ci/nightly-e2e.ts (or the reader it uses), its test.

## Progress

2026-11-29: cause was parseResults using the bare spec title, so the same title under different describes collapsed in dedupeByTitle (9 failed, 2 listed). Titles now carry the describe path ("rain > shows help"); known-red titleIncludes still matches. Test in tests/repo/nightly-status.test.ts.
