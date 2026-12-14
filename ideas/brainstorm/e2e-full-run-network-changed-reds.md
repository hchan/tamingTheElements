---
status: idea
added: 2026-12-13
priority: high
---

# Full-run reds from net::ERR_NETWORK_CHANGED console errors

The full run raw-20261213-151921-full-9932fa (sha e7c5d8e, 835 tests, 26 red, none known-red) had four specs fail only because the console-error check saw `Failed to load resource: net::ERR_NETWORK_CHANGED` (a PC network change, not a game bug): tester-mode.spec.ts:61, tester-mode.spec.ts:239, arcade-pan.spec.ts:126, move-wings-knees.spec.ts:32.

goal: decide in one place (the shared console-error filter) whether browser-level network-change errors are ignored or the spec retries; then rerun the four specs through the PC router and show them green.
files: the shared console-error helper under tests/e2e (find with `git grep -n "Failed to load resource" tests/e2e`), docs/TESTING.md if the rule is documented
test: a unit test that the filter drops ERR_NETWORK_CHANGED but keeps other failed-resource errors
acceptance: the four specs pass on merged main via the PC router; no real console error is hidden
sim: no
