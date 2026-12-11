---
status: done
priority: low
added: 2026-12-08
---

# sample-sfx start() throw frees the voice

`createSampler().play` counted the voice before `src.start()`; a throw leaked it and skipped the synth fallback. Wrap connect+start in try/catch, give the voice back, disconnect, return false.
