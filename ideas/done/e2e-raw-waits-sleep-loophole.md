---
status: done
added: 2026-11-29
---

# e2e raw-waits ratchet: sleep loophole

The ratchet in `tests/repo/e2e-raw-waits.test.ts` counted `waitForTimeout`, `waitForFunction` and unlabelled `expect.poll`, but a
`await new Promise((r) => setTimeout(r, 300))` sleep slipped past it.

Done 2026-11-29: `countSleeps` counts `new Promise(... setTimeout ...)` per spec (Playwright's `test.setTimeout` is not counted). The
existing sleeps (chat-screenshot, online-lobby-live, online-p2-action-bar, online-quick, online-result) are on `SLEEP_ALLOW` inside the
test file; any new sleep fails the ratchet. Migrating them to `waitFor` lets the allow-list shrink.
