---
status: done
added: 2026-12-21
priority: high
---

# Trim tests/e2e/responsive.spec.ts further (nightly e2e under 30 min)

Goal: cut the test-seconds of the always-nightly responsive spec. It was ~166 s at the e7d792b nightly (8 viewports); the P2 demotion
(d8efe4670) already moved six widths to responsive-wide.spec.ts, so what is left is two viewports x two tests plus the resize test.
Technique: reuse one booted page across the two viewports with `page.setViewportSize` for the menu/help/garrison/battle case, keep a fresh boot for
the case that asserts initial layout. Keep @smoke on the core case, drop no cited assertion, add no waitForTimeout. No phone/portrait/touch cases remain.

## Outcome

Closed with no spec change: the 166 s figure is stale. At e7d792b the spec ran 8 viewports x 2 tests (nightly per-test durations 4.9 to 19.8 s each, 17 results);
d8efe4670 (demote screenshot-heavy P1 to P2) and f6797c3e0 had already cut it to 2 viewports (800x600, 1280x720; @smoke kept on both 'canvas fits' cases)
plus the resize test, with the other six widths in responsive-wide.spec.ts (P2). No phone/portrait/touch cases remain, no screenshots, no raw waits.

BEFORE (HEAD 8824928, `TTE_E2E_VIA_QUEUE=0 corepack pnpm e2e -- tests/e2e/responsive.spec.ts`, `--fresh` is not on main; exit 99 "sha unknown", all 5 passed):
canvas fits 800 1.6 s, menu/help/garrison/battle 800 3.6 s, canvas fits 1280 1.9 s, menu 1280 3.8 s, resize mid-battle 3.6 s: 14.5 test-seconds (17 s wall).
e2e ran on: PC (job 20261221-123019-short-c4ccb4, short lane, sha unknown, 2026-12-21T04:34-08:00) -> exit 99

Considered and rejected: sharing one booted page across 800 and 1280 via setViewportSize saves one boot (about 1 s, under 7 percent of 14.5 s, the 15 percent bar
is about 2.2 s) and the 'canvas fits' cases must stay fresh boots because they assert initial layout and the boot resolution (pickResolution). Folding the two cases
per viewport has the same boot-sharing limit (arenaDemo manual boot vs START boot). So no after-runs were made. Remaining e2e budget is elsewhere.
