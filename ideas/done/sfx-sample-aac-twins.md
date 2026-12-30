---
status: done
priority: low
added: 2026-12-30
class: bug
---

# Sampled cues have no AAC twin for Safari before 18.4

The eight `public/assets/audio/sfx_*.ogg` cues were Ogg only (the 40 in `snd/` already had `.m4a` twins). Safari before 18.4
could not decode them and played the synth voice instead: no silence and no stalled load.

## Outcome

Each cue has an `.m4a` twin (`tools/assets/snd-m4a.sh`), and the sampler decodes it when the Ogg will not decode.
Tests: `src/game/audio/sample-sfx.test.ts`, `tests/repo/sound-aac-twins.test.ts`.
