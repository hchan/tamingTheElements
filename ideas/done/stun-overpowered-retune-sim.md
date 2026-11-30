---
status: done
added: 2026-11-28
sim: yes (SIM_VERSION 124, baseline and golden re-record) | size: medium | blocked-by: night NOT PUSHED, single sim claim
---
# Stun is overpowered: ranked retune levers (one sim slice, SIM_VERSION 124)

Owner, 2026-11-28 (twice): "stun is overpowered right now". Source findings: [control-streak-8s-investigation.md](../done/control-streak-8s-investigation.md)
(2026-11-28: longest game-tick streak 128-131 = cap 72 + Snag root 60; Snag after stun is 20 % (Normal) to 33 % (Hard) of streaks over 120 wall ticks)
and [balance-retune-candidates-v119.md](../done/balance-retune-candidates-v119.md) (melee mean .449 vs ranged .551; stun helps ranged kiters).

## Blocked: sim, night NOT PUSHED

No `src/core` work until the night is pushed and the single sim claim is free (`pnpm pool:check <slug> --sim yes --claim`). Take the "before" numbers
by day without a claim (read-only).

## Levers, ranked (current values at SIM_VERSION 123)

1. **Snag after stun (threshold 36).** `src/core/sim/systems/arcade/snag.ts` (root 60 = `SNAG_ROOT_TICKS` in `src/core/data/arcade-traps.ts`, immune
   `SNAG_IMMUNE_TICKS` 75): refuse the root (a wasted `snag` event, like the guard case) when the target's `comboStunTotal` is above 36 (half the cap), or count
   root ticks into `comboStunTotal`. Bounds the worst streak to about 36 + 60 = 96 game ticks (-27 % from 132). Try 20 only if 36 is not enough (it
   denies most Snags after a hit chain). Biggest lever: 84 % of long streaks at v85 held a Snag root.
2. **Combo stun cap.** `COMBO_STUN_CAP_TICKS` 72 -> 60 (and `SUPER_COMBO_STUN_CAP_TICKS` 80 -> 66, keep it above the single-super maximum or lone supers get cut).
   Both in `src/core/data/arcade.ts`. Tests pin both (`stun-flinch.test.ts`, `cc-downed.test.ts`, `sim-property-checks.ts`).
3. **Per-hit stun durations.** `HIT_STUN_TICKS` [12, 16, 20, 26] -> [10, 14, 16, 22]; `JUGGLE_STUN_STEP` 4, `MIN_HIT_STUN_TICKS` 6, `JUGGLE_LIMIT` 3 unchanged.
   Overrides in `HIT_STUN_OVERRIDE` (tornado 45 = `FREEZE_STUN_TICKS`, ice-blast 40, wyrm-coil 24, abyss-flash 20, Snag 12): trim ice-blast 40 -> 32 and
   tornado 45 -> 36 only if their stun-only streaks stay the longest after levers 1-2.
4. **Super stun.** The super entry of `HIT_STUN_TICKS` (26) and `SUPER_COMBO_STUN_CAP_TICKS` (80). Supers are rare, so touch only if the super
   chain share of long streaks is still high after levers 1-3.
5. **Post-cap invulnerability.** `RECOVERY_INVULN_TICKS` 20 -> 30 (and keep `STUN_IMMUNE_TICKS` 30): a capped combo cannot restart as fast. Cheapest
   anti-restart rule, but it also lengthens the safe window the attacker pays for, so last.

Apply one lever at a time in rank order, re-measure, stop when the targets below hold.

## Measurements (before and after each lever, label as measurement)

- `tsx tools/sim/control-streaks.mts 24 120 0 --level=3` and `--level=5` (1584 Arcade 1v1 matches per level): longest wall and game streak, count over
  120 ticks, share with a Snag root, mean game length. Targets: longest game streak at most 96 (Snag) and 79 (no Snag); mean no-control time per fighter down.
- `pnpm balance:compare` at load under 20 (1v1 and 2v2, standard seeds plus the seed-41 hold-out): race spread stays inside 37.5-63.0 % (1v1) and
  42.4-58.4 % (2v2); Snag heroes (curomo, echo, treenoc, wispera) and melee-vs-ranged (.402 cross) reported, since stun cuts hit ranged kiters.
- `pnpm sim:match --tournament --json` at Normal and Hard, 1v1 and 2v2: stalemates, timeouts, round length, lockShare (v119: .1759 1v1, .1063 2v2),
  supersPerMatch (6.80 / 19.39). Stun must stay a skill payoff, so lockShare should fall but not to zero.

## Acceptance

- `SIM_VERSION` 124 with a `version.ts` note stating the levers changed and the measured before/after.
- Arcade goldens and baselines re-recorded (`pnpm golden:record`, `pnpm balance:record`) with the stated reason "stun nerf after owner report 2026-11-28";
  Classic hashes unchanged.
- Existing stun tests updated to the new constants (import them, no literals); a new test fails without lever 1 (Snag refused above 36 stun ticks).
- determinism-reviewer pass (no `Date`, `Math.random`, transcendental `Math`; golden replays match in Node, Chromium, Firefox, WebKit).
- `pnpm gate:commit` green in the worktree before merge.

Progress (2026-11-28, ideas hygiene): a13f84ac7 merged only this slice idea. Nothing shipped; still blocked on sim claim and night push.

## Progress (2026-11-29): levers 1 and 2 shipped at SIM_VERSION 124 (branch stun-retune)

Snag refused above `SNAG_REFUSE_STUN_TICKS` 36 (live or just-expired `comboStunTotal`), `COMBO_STUN_CAP_TICKS` 60, `SUPER_COMBO_STUN_CAP_TICKS` 66.
Measurement (control-streaks 24 120 0, before -> after): Normal streaks over 120 wall ticks 1061 -> 913, longest game streak with Snag 130 -> 124,
without 79 -> 65; Hard 1324 -> 1278, with Snag 148 -> 118, without 79 -> 65. 1v1 balance spread 46.2-56.3 %. 2v2 (8 seeds) now 37.0-64.9 %, outside 42.4-58.4.
Not done and still owed as new ideas: the Snag-with-stun target of 96 is missed (a Snag lands first, a hit then stuns the rooted fighter: count root
ticks into `comboStunTotal`), levers 3-5, and a 2v2 life re-fit (`ARCADE_2V2_LIFE_PM`; morblass 37.0, glimmaw 64.9).
