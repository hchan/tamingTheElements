---
status: done
added: 2026-11-28
---

# Delete phone-only e2e cases

Owner order 2026-11-19: no phone/portrait/touch e2e tests. Source: ideas/brainstorm/efficiency-2026-11-23.md item 10.

Audit of tests/e2e/*.spec.ts (grep for 390/844, phone, portrait, hasTouch, isMobile, touch, mobile): every viewport is desktop
(smallest 700x500 in the responsive resize test, 800x600 in the responsive matrix). Hits are touch-button overlays on desktop,
hero "portrait" art, comments about already-removed phone checks, and `hasTouch: false`. No phone-only case remains, so no spec changed.
tools/ci/known-red.json has no responsive.spec.ts entry; no tools/ci/*.json override is stale.

Shipped: 2026-11-28, audit only, nothing deleted.
