---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check --claim refuses slugs that touch src/core when passed --sim no

A brief can be claimed with `--sim no` while its `--files` (or the idea's `Files:` line) lists `src/core` paths, which bypasses the single sim claim (exit 12).

Fix: when `--sim no` is given, exit non-zero (a new documented code in the usage text) if any listed path starts with `src/core`, or is sim data or a golden fixture. Test in the pool-check tests that fails without the change. Files: `tools/ci/pool-check.ts`.

Done: commit a2c1d7a57 (exit 16 in tools/ci/pool-check.ts), on main.
