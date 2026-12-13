---
status: done
added: 2026-11-29
---
# Crimson Fire wedge: real-game shot check

Spec: `tests/e2e/crimson-fire-cue-shot.spec.ts` (long gate, P2, visual; Lavax casts primary, shots at sim ticks 2, 4, 7, 12, plus a reduced-motion run).
Shots in the worktree `.scratch/crimson/` (before the fix: `.scratch/crimson-before/`). e2e ran on: PC (full lane), 2 passed.

Gotcha: the arena step input is `[p1, foe]`; the first pass sent the cast to the foe and shot the Eternal Void's chaos bolt instead.

## Verdicts (before fix, wedge alpha 0.22, colour 0xb4301c)
- t2: no wedge yet, only muzzle embers. OK (cue starts small).
- t4, t7: only the bolt sprite and its glow; the wedge is effectively invisible on the dark floor. FAIL (cue not readable).
- reduced t4: faint still wedge. Weak.

## Fix (view only, crimson-fire-cue.ts)
Wedge alpha 0.22 -> 0.55, colour 0xb4301c -> 0xd8481f.

## Verdicts (after fix)
- t2: embers at the muzzle, hero clear. OK.
- t4: orange wedge fans from the hand over the bolt, reads as fire, Lavax fully readable. OK.
- t7: wedge brighter and longer, fades toward the end, embers visible, hero readable. OK.
- t12: cue over, only the flying bolt remains (see the t12 PNG). OK.
- reduced t4: one still, steady wedge, no embers or growth. Reduced motion respected. OK.

## Notes
- The wedge reads as a short flame cone (about 80 world px), a little shorter than the full hit box looks next to the hero; acceptable.
- Shots were taken against the void floor only; an earth/air floor check is not done.
