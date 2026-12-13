---
status: done
added: 2026-12-13
priority: medium
---

# Split arcade-cues.ts: move the CUES table out

`src/game/audio/arcade-cues.ts` was 440 lines. The pure-data `CUES` table (and the `Layer` and `CueName` types) moved to
`src/game/audio/arcade-cue-table.ts`; `arcade-cues.ts` re-exports `CUES`, `CueName` and `Layer`, so importers are unchanged.
A test pins that both modules expose the same `CUES` object. Audio row of `docs/REPO-MAP.md` mentions the new file.
