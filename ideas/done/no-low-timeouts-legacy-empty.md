---
status: done
priority: low
added: 2026-12-12
sim: no
size: S
---

# no-low-timeouts-legacy-empty

Goal: Finish the shrink-only follow-up from ideas/done/process-pc-gate-unit-flakes.md: empty the LEGACY set (6 files left) in the timeout guard. Remove each file from LEGACY and run the guard. Most are false positives: browser-slot and tick-lock show only `timeoutMs:` options and `N * 60_000` arithmetic. For a real override that has a reason (pc-remote-upload-timeout.test.ts:36 already carries a `timeout-floor-ok:` comment), make the guard honour a same-line `timeout-floor-ok:` marker instead of a file allowlist. Keep the portrait-*-py and gpu-client-review entries only if they hold a real override; do not edit those art-tool tests.

Files: tests/repo/no-low-test-timeouts.test.ts, tests/repo/pc-remote-upload-timeout.test.ts

Test: the guard itself; add a case to it that fails on an unmarked low override in a fixture string and passes with the marker. Before the change, removing a LEGACY entry must fail or pass as expected.

Acceptance: LEGACY is empty or holds only named, commented files; gate:fast green; no src/core or .claude edits.
