---
status: in-progress
added: 2026-11-12
priority: medium
---

# Invisible or half-seen hero

Source of the idea: Archon II. Wraiths are mostly invisible and visible when they attack or reload. A stealth hero that shimmers; tells for the opponent and for the AI (it should not see through it either).

## Pool-check note (2026-11-30, ideas-hygiene-1130b)

Only the shimmer view slice shipped (fdb6acc6d); the AI "does not see through it" half and the reload/attack reveal tell are open. Idea stays; pool:check "merged but not moved" is a false positive.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: AI that does not see through the shimmer, and the attack/reload reveal tell.
- OPEN slice: AI does not see through the shimmer, plus a reveal tell on attack or reload (2026-11-30; only the shimmer view slice shipped).

## Shipped (2026-12-10)

Slices done: [wraith-cast-reveal-tell](../done/wraith-cast-reveal-tell.md) and [wraith-ai-blind-dark](../done/wraith-ai-blind-dark.md). Only the flag flip remains (owner/measure call).
