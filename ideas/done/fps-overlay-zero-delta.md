---
status: done
priority: low
added: 2026-12-08
---
# fps-overlay-zero-delta

src/game/platform/fps-overlay.ts: when frames share one rAF timestamp the average delta is 0 and 1000/0 prints "Infinity fps". Show "-- fps" instead. Test in fps-overlay.dom.test.ts.
