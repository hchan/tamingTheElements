---
status: done
added: 2026-12-08
priority: medium
---

# Per-hero voice SFX (slice of audio-and-music)

Each hero gets its own synth signature on hurt, KO and tag-in: the element voice bent by a fixed per-hero table (pitch, filter, envelope) in `src/game/audio/hero-voice.ts`. No assets, no sim change.

Done 2026-12-08: `hero-voice.ts` table for all 24 heroes, `createSynth(ctx, dest, tune)`, wired in `arcade-audio` (hurt on hitConfirmed, KO, tag-in) on the sfx bus node. Open: Classic mode events (`damage`) are not voiced per hero; announcer, per-arena music, mix pass remain in audio-and-music.
