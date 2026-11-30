---
status: done
added: 2026-11-27
---

# Merge: harden elementalShown (4 branches, one fix)

Same change (cleanse-info.ts own-key check plus a cleanse-clock test) built by four agents. None touch src/core, goldens or shared files.

- wt-idea-misc13 (98521906): hardens elementalShown against inherited keys; queued. Canonical.
- wt-idea-misc14 (80a1133f): same fix, unqueued. Duplicate: yes (of misc13).
- wt-idea-ship15 (2396a8f8): same fix, unqueued. Duplicate: yes (of misc13).
- wt-idea-ship12 (6992ec14): same fix with a cleanse-info.test.ts, plus moves harden-elemental-shown and refactor-split-Arena ideas to done; unqueued. Duplicate: yes for the code; the idea moves are not elsewhere.

Next step: merge misc13 via merge:queue. Drop misc14 and ship15 (duplicate). For ship12, cherry-pick only the idea-file moves (or drop if main already has them).

## What shipped

Already on main as 2396a8f88 (Harden elementalShown against inherited keys): cleanse-info.ts uses a Map lookup, so inherited keys cannot leak. harden-elemental-shown and the split-Arena idea already sit in ideas/done. The four duplicate branches need no merge.
