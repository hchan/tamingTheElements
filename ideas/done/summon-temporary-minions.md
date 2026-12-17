---
status: done
added: 2026-11-12
priority: medium
---

# Summon temporary minions

User idea 2026-11-12: an ability that summons temporary minions (small allies that fight for a few seconds, then vanish). Design questions: count cap per hero, life span in ticks, minion hp and damage, whether they can be Snagged or hit by area attacks, AI targeting (distract the foe or attack), a magic or cooldown cost, upkeep drain as in Archon II (see archon-adept-summons, and the shipped WP 39 trap system for the shared entity and timer plumbing). Sim change: new entity kind with an owner and expiry tick, all Int32Array state; use the add-ability skill, design first. Art: small baked sprites in the Fiara look.

## Remaining

Triage 2026-12-10: the Ember Moth ships behind `withSummons` (dark): data, trap-table entity, expiry, counterplay, AI use (done/summon-moth-*-slice.md; larger minion kinds are carried by archon-adept-minion-foundation, which absorbed archon-adept-minion-ai-and-hits). The go-live run was NO-GO (done/summon-moth-golive-slice.md, control in summon-moth-golive-control.md).

Open, one item: re-decide go-live of `withSummons` after retuning the moth (Ouroth +10.6pp, Brazgor +14.2pp, Rokcore -7.4pp 1v1; 2v2 Abyssor, Curomo drift), then SIM_VERSION bump and golden re-record. Baked art is the art session's; no HUD work is owed while the flag is off.

Retune measured 2026-12-10 (moth damage 14, step 3): still NO-GO, see done/summon-moth-retune-measure.md. No further retune.

Progress 2026-12-10: Guide trap variants show the Ember Moth for fire when withSummons is on (done/guide-ember-moth-variant.md).
- Progress: ?ff=summons demo hook done (ideas/done/ff-summons-demo-hook.md); screenshot spec still open.
- Progress: screenshot spec done (ideas/done/summon-moth-trap-art-shot.md): tests/e2e/trap-art.spec.ts lays the Ember Moth with ?ff=summons and saves arming and armed PNGs.

## Decision 2026-12-16

Closed as implemented (dark). Evidence: `git grep` shows the Ember Moth minion in src/core/data/arcade-minions.ts, arcade-traps.ts, sim/systems/arcade/trap.ts (expiry), scripted-ai/arcade-minion.ts, with tests (arcade-minions.test.ts, trap-moth*.test.ts, arcade-moth.test.ts), guide and ?ff=summons demo. It ships behind `withSummons` (flags.ts). Go-live was NO-GO and no further retune is planned (done/summon-moth-retune-measure.md); a future go-live is a new idea.
