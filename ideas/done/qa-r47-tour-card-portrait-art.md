---
status: done
shipped: ea2881580 (portrait over the element's painted tile, the splash style; elementBackdrop on the card since splash-s3; tests tour-select.dom.test.ts, tour-card-portraits.spec.ts)
added: 2026-11-27
---

# Tour stage card portraits blurry on flat purple (r47 #10, art)

Left over from [qa-r47-findings](../done/qa-r47-findings.md) after the code triage (2026-11-21). The Tour stage card portraits are low-res and blurry on a flat purple field, while the Tour splash art is the strongest painted art in the game. Reuse the painted splash style for the card art. Art-director gate applies (earlier brightening in [qa-r4-tour-card-art-mismatch](../done/qa-r4-tour-card-art-mismatch.md) did not fix the mismatch).

Shots (in `~/claudetmp/qa-r47/s/`, if still present): `tour-card1.png`, `tour-splash.png`, `tour-grid.png`.
