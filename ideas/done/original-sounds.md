---
status: done
added: 2026-12-30
priority: medium
---

# Replace every shipped sound with an original one

The sounds under `public/assets/snd/` had no licence record, and some carried other people's names in their tags.

## Outcome

All 48 sounds (40 cues in `snd/` plus the misspelt `cirmsonFire` twin, and the eight sampled elemental cues in `audio/`)
are synthesised from scratch by `tools/assets/sound-gen/generate.ts` with fixed seeds, as `.ogg` and `.m4a` without author
tags. `public/assets/{snd,audio}/CREDITS.txt` says they are original; no licence is stated there (the owner is deciding).
The AI text-to-audio generator and `snd-m4a.sh` are removed, and `pnpm assets:build` no longer copies the legacy sounds.

Test: `tests/repo/original-sounds.test.ts`.

Not verified: nobody has listened to the new sounds.
