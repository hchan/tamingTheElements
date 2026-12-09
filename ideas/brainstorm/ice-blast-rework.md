---
status: idea
added: 2026-11-12
sim: yes (Arcade ability data, SIM_VERSION bump; goldens/balance) | size: small | blocked-by: ability-usage-metrics
priority: medium
---

# Ice Blast is the weakest damage source (0.6%)

From docs/ABILITY-AUDIT.md finding 3. Morblass' Ice Blast: 15 damage, 6 s cooldown, 60x60, slow -2 for 3 s; 2.5 DPS, 1.8% of Classic and 0.6% of Arcade damage. The slow is never exploited by the AI. Options: shorten the cooldown to 4 s, add a small Arcade stun/slow tuned with Icicles follow-ups, or raise the slow. Arcade only needs SIM_VERSION bump; Classic is legacy.
