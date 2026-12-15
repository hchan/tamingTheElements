---
status: done
added: 2026-12-15
priority: low
---

# Visual pacing warm-up waits on a ready signal

tests/visual/pacing.spec.ts slept a fixed 1500 ms before the frame-pacing probe. It now waits (bounded, 15 s) until `__TTE__.arena.tick >= 75`
(1.5 s of sim at 50 Hz). The 800/3000/6000 ms waits in tests/visual/capture.spec.ts are intentional wall-clock frames; a comment says so.
tests/repo/e2e-raw-waits.test.ts scans tests/e2e only, so no fixture count changed. Unproven in a browser (no visual run).
