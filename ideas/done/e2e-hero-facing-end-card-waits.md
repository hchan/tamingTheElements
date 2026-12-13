---
status: done
added: 2026-12-13
priority: low
---

# hero-facing end-shots: result card wait must not swallow failures

`tests/e2e/hero-facing-end-shots.spec.ts` waited for `.matchEndMain` and the result-card still with `.catch(() => undefined)`, so a card that never
rendered was screenshotted as whatever was on screen and the spec passed. Now `.matchEndMain` is a hard wait; the still stays a soft wait (heroes
without one keep the portrait card) and a timeout adds a `no-still` test annotation. Long gate: visual, no tag.
