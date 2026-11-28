---
status: idea
added: 2026-11-28
---

# online-result: arena starts 110 px below the top of the screen

Nightly full e2e 2026-11-28 (main 3131139) and a PC short run on c3d6b8c: every test in `tests/e2e/online-result.spec.ts` fails in `pickAndReady` at "arena starts at the top of the screen" (`#game` top is 109.9 px, expected 0 to 2), twice each, so it is deterministic, not a flake. Either the in-match layout regressed (a header or margin now sits above `#game` during a quick match) or the assertion is stale. Next step: screenshot a quick match at the test viewport, then fix the layout or the assertion. Until then the 8 tests are recorded in `tools/ci/known-red.json`.
