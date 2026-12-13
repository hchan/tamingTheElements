---
status: done
added: 2026-12-12
priority: low
---

# naive-bot-probe-bad-race

Verified by running the tool today (scout 7).

- **Files:** tools/sim/naive-bot-probe.mts, new tests/repo/naive-bot-probe-args.test.ts
- **Goal:** a bad race argument (`--bogus`, `--help`) throws from src/core/data/ids.ts with a stack and exits 1. Check both race args against the roster before characterId(); on a bad value print the usage from the header comment and exit 2; `--help` exits 0. Read src/core only, do not edit it.
- **Test:** spawn the tool with --bogus: status 2, stderr names it, no ids.ts stack line; --help status 0.
- **Acceptance:** the test fails before the change and passes after; existing tests for the tool stay green; no src/core edits.
