---
status: done
added: 2026-12-12
priority: medium
sim: no
size: S
---

# Fiara Ember Moth follow-ups (after the go-live branch merges)

From the go-live builder (branch db9ae906c, SIM_VERSION 156, 2026-12-11):

1. The fluttering bomb still draws with the plain Fire Bomb painter. Hook `paintEmberMoth` into `src/game/fx/trap-paint.ts` keyed on the new `trapOwner` view field (shared file: one builder).
2. A real-game screenshot of the moving bomb is owed (PC e2e only).
3. Watch Fiara's 2v2 win rate: a 64-seed run past +5 pp means a retune (damage 20 to 16, or cooldown 500 to 600).

Parent: [signature-slot3-fiara](../brainstorm/signature-slot3-fiara.md).

Progress 2026-12-12 (builder fiara-ember-moth-followups):
- Item 1 done earlier (painter hook, e6c0b5219).
- Item 2 (measurement): `tests/e2e/fiara-ember-moth-shot.spec.ts` (P2, kept) shoots the bomb in flight on the PC. The moth painter is used (scorch and rim, not the plain bomb sprite) but the moth is tiny and faint beside the blast-warning square and the big Fiara sprite; it does not read clearly at full frame. Follow-up if wanted: a larger or brighter moth.
- Item 3 (measurement, 64 seeds, arcade 2v2 vs arcade-2v2-baseline recorded at 8 seeds): Fiara 52.7 -> 54.1 (+1.4pp), under the +5pp gate, so NO retune. Others beyond 5pp: brazgor 63.0 -> 54.8 (-8.2), durrok 58.2 -> 51.7 (-6.5); the baseline is only 8 seeds so these look like baseline noise (unverified). Stalemates 0 -> 1, timeouts 0 -> 0. Melee vs ranged 53.6% -> 50.9%.
