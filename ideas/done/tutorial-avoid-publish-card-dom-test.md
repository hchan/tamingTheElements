---
status: done
added: 2026-11-30
---

# publishCardAvoid dom test

`publishCardAvoid` (src/game/app/tutorial-avoid.ts:20) is untested; the node test covers only `cardAvoidRect` and `publishAvoidRect`. Add src/game/app/tutorial-avoid.dom.test.ts: no registry is a no-op; hidden `#tutorialCard` or no canvas publishes undefined; visible card plus canvas publishes the `cardAvoidRect` value (stub `getBoundingClientRect`).
