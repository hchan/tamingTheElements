---
status: done
added: 2026-12-10
priority: low
wp: gnarl-recovery-cooldown-fix
---

# Gnarlroot cast lock uses the sapling's own cooldown

Twin of [ai-gnarl-match-test](ai-gnarl-match-test.md), fixing the gap it left. `inTrapRecovery` (src/core/sim/systems/arcade/stun.ts) derived the
cast lock from `trapReadyAt - TRAP_COOLDOWN_TICKS` (500); Gnarlroot's cooldown is `GNARL_COOLDOWN_TICKS` (700), so the planter could not walk for about 214 ticks.
New `trapCooldownTicks(s, id, thorn = GNARLROOT_ENABLED)` returns the Gnarlroot cooldown for Treenoc with the flag on, else 500; `inTrapRecovery` takes an optional
`thorn` argument and uses it. Flag off (default): identical formula, so hashes and goldens are unchanged, no SIM bump.
Test: `arcade-gnarl-match.test.ts` pins the lock ending TRAP_CAST_TICKS after planting with the flag on (fails without the fix: "expected true to be false").

Gaps: the other flagged trap kinds (Tusks 700, Shell 650, Devil 650, Leech/Lava 600, Maw/Urchin 550) have the same 500 assumption in `inTrapRecovery`;
`movement.ts` still calls `inTrapRecovery` with the default flag, which is correct while the flag is a const. A per-kind helper would cover them when those go live.
