---
status: idea
added: 2026-12-12
priority: high
sim: no
---

# Nightly red: audio-mute spec

Failing title: "Ctrl-M toggles mute in a battle, the first key press unlocks audio, and the choice persists" (tests/e2e/audio-mute.spec.ts), nightly full e2e at 078f5c6, not known-red. Blocks the push. Suspect: audio unlock change (`void audio.unlock()`, 5f212333b).
