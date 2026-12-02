---
status: done
added: 2026-12-01
---

# coord:tick silent failures

Sim: no. Size: S. Files: tools/ci/coord-tick.ts, tests/repo/coord-tick.test.ts.
Covers scout slugs coord-tick-merge-count-unreadable-stamp and coord-tick-step-timeout-label.

1. An unreadable or unknown stamp sha made "merges since last tick" a silent 0; it now prints `merges: unknown (stamp <sha> unreadable)`.
2. A step killed by the 600 s spawnSync timeout showed as `RED exit 1`; it now shows `RED <step> TIMEOUT after 600 s (killed)`.
