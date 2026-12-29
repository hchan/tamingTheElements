---
status: done
added: 2026-12-29
priority: medium
class: bug
Sim: no
---

# Hero and ability text: no more legacy spelling mistakes

## Problem

Players read the old game's mistakes on the hero page, the hero panel and the garrison hero details: "inPria",
"guardions", "their desire is now rule Pria", "born in molten", "neither sleep or rest", "Addtional info",
"Project grows" and double spaces.

## Fix

Correct spelling, grammar slips and double spaces only (decision delegated to the coordinator). The legacy fixtures stay;
the parity tests compare through a listed table of corrections.

## Outcome (2026-12-29)

- Hero descriptions are corrected in `src/core/data/text-ids.ts` (display strings only; no sim state, golden or
  SIM_VERSION change). `src/core/data/characters.test.ts` lists every word changed from the legacy fixture.
- Move details are corrected where they are drawn (`src/ui/screens/ability-words.ts`, `character-details.ts`):
  `describe.ts` and the ability data keep the legacy strings their parity tests pin.
- Test: `src/ui/screens/player-text-spelling.dom.test.ts`, seen failing on the old text.

Seen, not changed (style, not spelling): most legacy descriptions have no final full stop; "fierce but yet" (Fiara);
"having seen ..., their desire" (Pax); "stay neutral over the battles" (Lavax).
