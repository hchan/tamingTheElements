---
status: done
added: 2026-12-15
priority: medium
---

# tools-ci blocking sleep share, rest

Migrate the last inline `new SharedArrayBuffer(4)` / `Atomics.wait` copies (tools/ci/mq-add.ts, nightly-fix.ts, pool-check.ts) to `blockingSleep` from tools/sleep.ts and empty the allowlist in tests/repo/tools-ci-blocking-sleep-share.test.ts.
