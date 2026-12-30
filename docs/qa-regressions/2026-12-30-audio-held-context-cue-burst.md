---
date: 2026-12-30
report: "After Escape (or pad B) as the first input, sound cues piled up on the suspended audio context and could burst at the next input"
cause: "Cues started sources on a context whose resume was still pending ([idea](../../ideas/done/audio-held-context-cue-burst-1230.md))"
test: "src/game/audio/held-context-cues.test.ts"
screenshot: "none"
---
One defect found by review (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
