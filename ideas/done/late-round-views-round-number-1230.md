---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Round lines say "round 0" when the round views load after the intro

## Goal

The round banner and announcer are a lazy chunk. If it arrived after the intro (slow line), `sync` took nothing, so the
round's result was shown and spoken as "You win round 0".

## Files

- `src/game/hud/round-announcer.ts`
- `src/game/hud/round-announcer-late-load.test.ts`

## Outcome

`sync` takes the round number and score in every phase; only the intro shows a banner. Test:
`src/game/hud/round-announcer-late-load.test.ts` (both cases failed before the fix). Not reproduced on a real slow line.
