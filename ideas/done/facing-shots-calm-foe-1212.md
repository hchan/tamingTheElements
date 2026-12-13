---
status: done
priority: low
sim: no
added: 2026-12-12
---

# Facing shot specs: use a calm foe so KO and right-side crops are readable

The KO and right-side frames in `tests/e2e/hero-facing-end-shots.spec.ts` and `hero-facing-action-shots.spec.ts` are cluttered by the fiara foe's fx and the K.O. banner, and some left crops clip the hero. Hide fx or use a still foe, and widen the crop. Also check why the abyssor (front-declared) victory card shows no still in `victory-card`. Source: hero-facing-wrong-direction-1212 slice findings.

## Findings (done 2026-12-12)

- Cause of the cluttered KO and right-side frames: the pan camera eases toward the placed fighters, so a shot straight after `place` framed the old spot (the hero clipped at the left edge, the foe's red lock ring over the hero). Fix: `settleCamera` in tests/e2e/support/facing-shots.ts (steps and rAFs until `arena.camera().centerX` is stable), called after `setup` in the end and action specs; the end spec places the pair far apart (300 / 900) so the centred K.O. banner and the foe stay off the hero.
- Abyssor victory card: not a bug. The `.matchEndStill` is fetched (200) and shown; the still is the cut-out octopus art in a gold glow, which looks like the portrait card. The KO card for abyssor shows its own KO still. No product change.
- Long gate (no tag): visual shots, minutes per hero.
