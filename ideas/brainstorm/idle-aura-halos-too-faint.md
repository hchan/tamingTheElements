---
status: idea
added: 2026-11-29
sim: no
---

# Idle aura halos too faint in real-game shots

Real-game screenshots of the idle halos (branch `idle-aura-shots`, spec `tests/e2e/idle-aura-shots.spec.ts` at 4ad08f12b) show water (Curomo) with no visible halo, fire and earth marginal, and air clearest.

Do next: tune the per-element halo alpha/size (view only, no sim change) so water reads and fire/earth are clearly visible, then re-shoot with `--repeat-each=1` (cheap). The `idle-aura-shots` branch is also unmerged and can go through the merge queue first. Acceptance: a new real-game screenshot shows a visible halo for all four elements.
