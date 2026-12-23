---
status: in-progress
added: 2026-12-23
priority: medium
class: e2e-trim
---

# Fast arena teardown for e2e (8-11 s per arena swap on the PC)

Measured in e2e-arcade-super-trim-1223: leaving an arena page (navigation to about:blank or the next arena) costs 8-11 s of Phaser/WebGL teardown under SwiftShader, which is about 60% of arcade-super's 28 s and likely of every multi-boot spec. Idea: a test-only hook (`__TTE__.arena.release()` or a WebGL context `loseContext()` plus texture destroy before navigation) that frees the GPU resources cheaply, then measure a spec with 3 boots. If it holds, apply spec-wide in tests/e2e/support (owner of that folder).
