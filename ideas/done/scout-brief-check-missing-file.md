---
status: done
added: 2026-12-13
priority: medium
---

# scout-brief-check: missing file and flag-like argument

`tools/ci/scout-brief-check.ts` threw a stack trace on a nonexistent path and treated `--help` as a path. It now prints
`cannot read <path>` and exits 2 for an unreadable file, and prints usage and exits 2 for a flag-like first argument.
Tests in `tests/repo/scout-brief-check.test.ts` spawn the CLI with `/nonexistent` and `--bogus`.
