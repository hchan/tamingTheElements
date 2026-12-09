---
status: done
added: 2026-12-01
source: coordinator red-main
---
# e2e-route tests: `e2e ran on:` line format

4 tests in tests/repo/e2e-route-{queue-short-default,queue-short,queue,routed}.test.ts failed on main since f7ffecb7a, which added ` = snapshot of HEAD <sha7>` after the sha on the `e2e ran on:` line (intended) and updated only e2e-run-sha-stamp.test.ts. Fix: the 4 regexes accept the optional note; no parser of the line depends on that segment.
