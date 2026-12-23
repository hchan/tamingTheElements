---
status: done
added: 2026-12-23
priority: medium
sim: no
class: feature
---

# Delayed hyper S10: real-game proof of the TEAM HYPER chain

Slice S10 of docs/design/delayed-hyper.md. DELAYED_HYPER_ENABLED is live since S7; the counter view (S5) is pure. A PC e2e
drives a 3v3 Arcade match through a three-link chain (cut, partner swap, chained super) and takes a real-game screenshot.

## Outcome

Spec tests/e2e/delayed-hyper-shot.spec.ts (PC e2e green, job 20261223-105258-short-48494e) plays a 3v3 Arcade team through three Super presses: each
fresh press cuts the running super, swaps the next teammate in at the caster's spot and shows that hero's own cut-in; it asserts three
distinct heroes, distinct cut-ins and the spent bars. Shot: docs/qa/delayed-hyper-team-chain.png (third link, Curomo's GLACIER CRASH cut-in, the
other two heroes on the bench chips). Finding: the HYPER x2 / TEAM HYPER banner is not drawn, the Phaser sink has no `banner`; filed as
ideas/in-progress/delayed-hyper-banner-sink-1223.md.
