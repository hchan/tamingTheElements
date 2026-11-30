---
status: idea
added: 2026-11-30
sim: no
size: small
---

# Review minors: lease module

Minors from the `tools/ci/lease.ts` review (rearch-s2a-lease-module).

- The release-after-takeover test also passes against the old code (a documentation test, there is no seam); add a seam or a test that fails without the fix.
- The heartbeat is still read-check-temp-rename, leaving a small race window.
- The unreadable-file grace uses real `Date.now()` instead of the injected `now`.
