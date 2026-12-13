---
status: done
priority: high
added: 2026-12-09
---

# fix-gem-audio-silent

Main was red on arcade-cues.test.ts and arcade-audio.test.ts after the element-gems G1 merge added the gemTaken event (kind 87) without a SILENT cue entry. Added the entry and the null in the audio test map.
