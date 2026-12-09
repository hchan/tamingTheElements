---
status: done
priority: low
added: 2026-12-08
---

# Shift callout-pop-lanes e2e down to unit tests

Result: nothing to do. After e2e-shrink-combo-anchor-pop-lanes the spec keeps only S5b (call-out pinned under the scrim slides sideways
clear of the real pop, chips and frame margins, needs the live overlays) and S4 (reduced motion: grey numbers keep clear of call-outs;
unit tests in src/game/fx/defence-view-callouts.test.ts cover hold-still and dimming but not the number-box clearance on the real
scene). Both are integration checks with no unit equivalent, so nothing was removed and no floors or durations changed.
