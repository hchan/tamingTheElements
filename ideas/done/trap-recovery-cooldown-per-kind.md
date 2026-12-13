# Trap recovery cooldown per dark kind

status: done
added: 2026-12-10
priority: low

`trapCooldownTicks` / `inTrapRecovery` (src/core/sim/systems/arcade/stun.ts) now look up each dark trap kind's own cooldown by owner hero
(Gnarl 700, Tusks 700, Shell and Devil 650, Leech and Lava 600, Maw and Urchin 550; Flutter, Chime and Slime 500, same as default), only when
that kind's flag is on; otherwise TRAP_COOLDOWN_TICKS. Flags default to the constants (all off), so default behaviour is byte-identical: no
SIM_VERSION bump, goldens unchanged. Test: src/core/sim/systems/arcade/trap-cooldown-per-kind.test.ts (table over all 11 kinds, on/off); with
stun.ts reverted it fails 7 cases, e.g. `expected 500 to be 650`.

Gaps: lookup is by owner only (castTrap also requires the trap kind to match, e.g. Lavax with withSummons plants a Moth); movement.ts still
calls inTrapRecovery with default flags, so a match with a dark flag flipped on needs the flags threaded through (movement.ts not in scope).
