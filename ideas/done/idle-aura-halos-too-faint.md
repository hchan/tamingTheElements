---
status: done
added: 2026-11-29
sim: no
---

# Idle aura halos too faint in real-game shots

Real-game screenshots of the idle halos (branch `idle-aura-shots`, spec `tests/e2e/idle-aura-shots.spec.ts` at 4ad08f12b) show water (Curomo) with no visible halo, fire and earth marginal, and air clearest.

Do next: tune the per-element halo alpha/size (view only, no sim change) so water reads and fire/earth are clearly visible, then re-shoot with `--repeat-each=1` (cheap). The `idle-aura-shots` branch is also unmerged and can go through the merge queue first. Acceptance: a new real-game screenshot shows a visible halo for all four elements.

## Done (2026-11-29, branch idle-aura-tune)

Halo alpha scale (fire 1.35, water 1.4, earth 0.9/0.7) and size/colour raised in idle-aura-view.ts and idle-halo.ts. Viewed shots (PC, job 20261129-233116-full-2bcc4f): water and fire now read clearly, air unchanged and clear, earth is a visible but faint dust pool at the feet (weakest; a brighter/larger variant rendered no pool on a Mac fallback run and was reverted). Follow-up: earth could use a tinted-glow halo or a brighter pall if still too faint.
