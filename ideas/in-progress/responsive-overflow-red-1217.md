---
status: in-progress
added: 2026-12-17
priority: high
---

# Nightly full-e2e red at 650ce13: responsive.spec 9 failures (responsive-overflow-red-1217)

PC full lane at 650ce13: 9 reds in tests/e2e/responsive.spec.ts (line 111 at 7 viewports, line 204). Same cause as nightly-red-responsive-2026-12-17: 2c25dd9fa turned startBattle's replaceChildren(host) into append(host), leaving the visible Loading h1 above the canvas. Fixed on main by 5b50c97ae (after 650ce13). This idea verifies the fix with the router on merged main.
