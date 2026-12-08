---
status: done
added: 2026-12-01
source: coordinator red-main
---

# nightly-e2e-tier test: submit-retry --tier rest uses the rest status dir

On main, `tests/repo/nightly-e2e-tier.test.ts` "an explicit --tier wins over the failed row" failed 1/8: it expected
`readStatus(join(dir,'gate'))?.tier` to be `rest` but got `important`. Commit 2c69c965a (nightly-rest-retry-routing) deliberately routes
`submit-retry --tier rest` to the rest status dir (`tools/ci/nightly-e2e.ts`, `nightly-rest.ts`) and updated `nightly-rest-collect.test.ts`
but not this test, whose comment "submit-retry is not rerouted" was false.

Fix (test only): the failed row for the rest retry lives in `gate/rest`; assert the retry status lands there with tier `rest` and the
important-tier status in `gate` is untouched. No change to `tools/ci/nightly-e2e.ts` or `nightly-rest.ts`.
