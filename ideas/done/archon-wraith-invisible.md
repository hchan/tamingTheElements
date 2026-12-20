---
status: done
added: 2026-11-12
priority: medium
---

# Invisible or half-seen hero

Source of the idea: Archon II. Wraiths are mostly invisible and visible when they attack or reload. A stealth hero that shimmers; tells for the opponent and for the AI (it should not see through it either).

## Pool-check note (2026-11-30, ideas-hygiene-1130b)

Only the shimmer view slice shipped (fdb6acc6d); the AI "does not see through it" half and the reload/attack reveal tell are open. Idea stays; pool:check "merged but not moved" is a false positive.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE (2026-12-20): AI blindness shipped dark as wraith-ai-blind-dark, reveal tell as wraith-cast-reveal-tell.
- DONE (2026-12-20): both slices above are merged and tested; nothing open.

## Shipped (2026-12-10)

Slices done: [wraith-cast-reveal-tell](../done/wraith-cast-reveal-tell.md) and [wraith-ai-blind-dark](../done/wraith-ai-blind-dark.md). Only the flag flip remains (owner/measure call).

## Outcome (2026-12-20)

Closed. Shimmer view: `ghostAlpha`/`shimmer` pulse 0.3-0.6, steady 0.85 when revealed, in `src/game/views/shimmer.test.ts`. AI blindness to a translucent foe (flag `ARCADE_AI_TRANSLUCENT_BLIND_ON`, dark by default; flipping it is an owner/measure call, not part of this idea) in `src/core/agents/scripted-ai/arcade-translucent.test.ts`. Reveal tell: [wraith-cast-reveal-tell](wraith-cast-reveal-tell.md).
