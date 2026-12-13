---
status: done
added: 2026-12-13
priority: medium
---

# nightly-watch-sleep-verify rejects unknown flags and unreadable files

`tools/ci/nightly-watch-sleep-verify.ts` ignored an unknown flag such as `--job-runing` and threw a stack trace on a missing log.
Now an unknown flag exits 2 with usage, and an unreadable file exits 2 with a one-line message. Tests in `tests/repo/nightly-watch-sleep-verify.test.ts`.
