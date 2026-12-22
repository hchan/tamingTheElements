---
status: done
added: 2026-11-12
priority: medium
---

# Super cinematic and KO camera

Source of the idea: Street Fighter II / Marvel vs Capcom. A short zoom and dim on supers and a slow-mo KO, as in Capcom's later games. View only, skippable, reduce-motion safe.

## Follow-up (2026-11-16)

Add: tag cinematics alongside supers (tag-in and tag-out stingers); render-only, reduce-motion safe. Per-hero art: see hero-special-move-presentation-art.md. Size M. GPU-suitable: optional for art stills. Owner-gated: no.

## Progress

- 2026-11-29: Super cut-in shipped (`super-cinematic.ts`, `super-view.ts`). KO slow-mo already exists: sim half-speed for `KO_SLOWMO_TICKS` (`isSlowMoHold`, FUN-DESIGN 2.10) plus the render-only KO camera punch-in (`hit-feel.ts`, `arena-pan.ts` `punchAnchor`, none under reduced motion) and the KO desaturation wash (`shock-view.ts`). No new KO code needed. Still open: tag-in and tag-out stingers (follow-up 2026-11-16).

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: tag-in and tag-out stingers (tag-out 436424c43, `src/game/hud/tag-out-fx.test.ts`; tag-in drop 65666815f, `src/game/views/tag-entry.test.ts`).

## Closed (2026-12-08, ideas-close-shipped-sweep-2)

Shipped: super cut-in, KO slow-mo and punch-in, tag-out stinger (436424c43), tag-in drop-in (65666815f). Nothing open.

## Outcome

Super cut-in, KO slow-mo and punch-in, tag-out stinger and tag-in drop all shipped. Test: `src/game/hud/tag-out-fx.test.ts` (also `src/game/views/tag-entry.test.ts`).
