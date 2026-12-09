---
status: done
added: 2026-12-08
sim: no
size: S
---

# Dedupe whiteNoise() in the audio chunks

`whiteNoise()` existed twice, word for word (`src/game/audio/arcade-audio.ts` and `src/game/audio/element-sfx.ts`). Move it into
`src/game/audio/white-noise.ts`, typed on a minimal `{ createBuffer, sampleRate }` context, and import it from both. Update the
`element-sfx.ts` header (it imported only types) and check the lazy chunk split still holds via `pnpm build`.

Acceptance: `git grep -n "function whiteNoise" src` shows one definition; audio tests pass.
