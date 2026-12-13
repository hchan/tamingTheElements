---
status: done
added: 2026-12-13
---

# Arcade hero synth teardown

`addArcadeLayer` made a second synth for hero voices whose output gain and in-flight voices were never disconnected at teardown, and none were counted in `liveNodes`.
Fixed: `Synth.dispose()` (element-sfx.ts) disconnects its out and every live voice and stops further play; the teardown calls `heroVoice?.dispose()`.
Tests: element-sfx.test.ts (dispose) and arcade-audio.test.ts (hero voice teardown).
