---
status: idea
added: 2026-11-30
---

# links-test-dir-and-root-paths

`tests/repo/links.test.ts` only checks backticked paths that end in a file extension. Extend the regex to also check directory paths such as `tools/ci/` and root files such as `package.json`, so stale references to them fail the test.
