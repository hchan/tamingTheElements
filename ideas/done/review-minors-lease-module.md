---
status: done
added: 2026-11-30
sim: no
size: small
---

# Review minors: lease module

Minors from the `tools/ci/lease.ts` review (rearch-s2a-lease-module).

- The release-after-takeover test also passes against the old code (a documentation test, there is no seam); add a seam or a test that fails without the fix.
- The heartbeat is still read-check-temp-rename, leaving a small race window.
- The unreadable-file grace uses real `Date.now()` instead of the injected `now`.

## Done 2026-11-30 (review-minors-lease-module)

Items 1 and 3 fixed (`releaseLease` got a `beforeMove` seam with a test that fails without it; the unreadable grace uses the injected `now`, with a test). Item 2 (heartbeat read-check-temp-rename window) left as is on purpose: moving the file aside for the check would let an acquirer O_EXCL-create during the gap, which is worse than the current window.
