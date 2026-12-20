---
status: done
added: 2026-12-20
priority: medium
sim: no
size: small
---

# Delayed hyper S5: pure per-team counter view

Spec: docs/design/delayed-hyper.md (S5, D13). The inline counter from mvc-meter-s5-banner moves into a pure module
src/game/fx/hyper-counter-view.ts (HYPER x2, x3, TEAM HYPER; reset on unchained superStarted and round start), event-fx.ts
makes one call. Dark: no chained events while DELAYED_HYPER_ENABLED is false.

## Outcome

A dormant inline counter already existed (mvc-meter-s5-banner). It is now the pure HyperCounterView in src/game/fx/hyper-counter-view.ts with its own test; event-fx.ts only calls it. No sim change, no screenshot (dark until S10).
