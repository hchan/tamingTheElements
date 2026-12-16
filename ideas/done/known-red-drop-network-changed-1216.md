---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Drop the two ERR_NETWORK_CHANGED known-red entries (2026-12-16)

Removed arcade-stage-floors and round-result from tools/ci/known-red.json: their b6284cd failures were "Failed to load resource: net::ERR_NETWORK_CHANGED" console errors (nightly-fix-report.md), filtered since 033784076 (not in b6284cd); neither spec has its own console listener. Kept cutin lavax and roster24-pick zephra (arena-ready timeouts). Not changed: `supersedingGreen`'s `if (!red) return undefined;` is not dead: `exec(...)?.[1]` is `string | undefined`, and removing the guard fails typecheck on `startsWith(red)`.
