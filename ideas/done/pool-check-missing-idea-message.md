---
status: done
added: 2026-11-29
---

# pool:check: say "no idea file" instead of printing the usage line

`pnpm pool:check <slug> --files a --sim no` with a slug that has no idea file on main prints the bare usage line and exits 2. Code 13 (no idea file) should be reported with the slug and the folders searched.

Files: tools/ci/pool-check.ts, its test in tests/repo or tools/ci. Test: a made-up slug with valid flags exits 13 with a message naming the slug. Acceptance: usage line only for malformed flags.
