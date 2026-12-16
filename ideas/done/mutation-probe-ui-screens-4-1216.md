---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Mutation probes for src/ui helpers, batch 4

Hand-mutated 15 conditions in display-scale, arcade-versus-hints, assist-label, garrison-model and pick-model. Six survived the sibling tests and are now pinned in `src/ui/screens/screens-4-mutation-probes.test.ts`: the portal button message at 2 heroes, `rowView` slugging a multi-word name (Eternal Void), `setAt` bounds at i == length, `stageHintText` empty kept value, `complete`/`allMine` on an empty team, `orderNumber` null for an unselected id. The other nine were already killed by siblings. No production edits kept.
