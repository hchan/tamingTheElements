---
status: done
added: 2026-12-15
priority: low
---

# Trim ambient spec timeouts to measured need

The ambient specs were already tick-based (manual `arena.step`, `framesN`, no waitForTimeout). Only per-test timeouts were trimmed.
PC SwiftShader measurements (2 runs): ambient-overlays stage tests 40-66 s (240 s -> 200 s), storm 22 s (240 s -> 120 s),
ambient-overlays-stages 70-90 s (600 s -> 300 s). ambient-weather tests 72-132 s: 240 s is only 1.8x, so left unchanged.
