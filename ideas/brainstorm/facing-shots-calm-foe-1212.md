---
status: idea
priority: low
sim: no
added: 2026-12-12
---

# Facing shot specs: use a calm foe so KO and right-side crops are readable

The KO and right-side frames in `tests/e2e/hero-facing-end-shots.spec.ts` and `hero-facing-action-shots.spec.ts` are cluttered by the fiara foe's fx and the K.O. banner, and some left crops clip the hero. Hide fx or use a still foe, and widen the crop. Also check why the abyssor (front-declared) victory card shows no still in `victory-card`. Source: hero-facing-wrong-direction-1212 slice findings.
