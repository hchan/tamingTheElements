---
status: done
added: 2026-12-13
priority: medium
---

# e2e-port.ts rejects unknown flags

tools/ci/e2e-port.ts, run directly, now prints usage and exits 2 on an unknown argument (`--help` exits 0; no args prints the default port).
Removed from tests/repo/fixtures/argv-unknown-flag.json. ci/gate-fast.ts stays in the baseline: the ratchet still flags it without the entry
(its argv read has no rejection pattern the scanner recognises), so the entry is not stale.
Test: tests/repo/e2e-port-argv.test.ts.
