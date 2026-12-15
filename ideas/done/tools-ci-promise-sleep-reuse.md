---
status: done
added: 2026-12-15
priority: medium
---

# tools/ci uses the shared sleep helper

mq-runner.ts and push-main.ts defined inline `new Promise((r) => setTimeout(r, ms))` delays. They now import `sleep` from `tools/sleep.ts`.
A ratchet (tests/repo/tools-ci-no-inline-sleep.test.ts) flags the inline pattern in tools/ci. merge-queue.ts and gate-fast-dedupe.ts still have it and sit on an allowlist in the test (other briefs touch them); remove entries as they are converted.
