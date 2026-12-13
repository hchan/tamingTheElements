---
status: done
added: 2026-12-12
priority: low
---

# Pasting a replay link followed by other text is rejected

`decodeShareText` in `src/game/app/replay-share.ts` keeps everything after `#replay?`, so `'look ' + link + ' gg'` gives "Replay text is damaged." and `link + '\nnice game'` gives "Not replay text.", while the bare link decodes.

## Brief
- files: `src/game/app/replay-share.ts`, `src/game/app/replay-share.test.ts`
- goal: cut the fragment at the first whitespace (`t.slice(at).split(/\s/)[0]`). A real link has no raw whitespace because `encodeShareLink` uses `encodeURIComponent`. Messages unchanged.
- test: both wrapped forms decode to `{ ok: true, json: '{"a":1}' }`; wrapped `TTE-REPLAY1:` text still decodes.
- acceptance: new cases pass, existing `readShareLink` tests unchanged.
- sim: no. size: S.
