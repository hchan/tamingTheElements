---
status: idea
added: 2026-11-12
priority: medium
---

# Summon temporary minions

User idea 2026-11-12: an ability that summons temporary minions (small allies that fight for a few seconds, then vanish). Design questions: count cap per hero, life span in ticks, minion hp and damage, whether they can be Snagged or hit by area attacks, AI targeting (distract the foe or attack), a magic or cooldown cost, upkeep drain as in Archon II (see archon-adept-summons, and the shipped WP 39 trap system for the shared entity and timer plumbing). Sim change: new entity kind with an owner and expiry tick, all Int32Array state; use the add-ability skill, design first. Art: small baked sprites in the Fiara look.

## Remaining

Open: the sim twin ships only the data and helpers (see done/summon-temporary-minions-slice.md Remaining): minion entity kind and state, summon command, expiry and upkeep systems, AI, Snag and area-hit rules, SIM_VERSION bump and goldens, baked art, HUD.
