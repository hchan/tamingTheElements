---
status: done
added: 2026-12-16
priority: high
size: M
sim: yes (dark, hash-neutral with yAssist off; SIM_VERSION stays 166)
---

# Assist entry cast, stay and leave (S8 of mvc-assist-sim-chain)

Parent: `mvc-assist-sim-chain` (FUN-DESIGN 2.31b).

- `assistStep` places the assistant ASSIST_OFFSET_PX (96) behind the caller (clamped to the arena, caller facing and aim); it stays benched.
- When `entering` ends: cast the variant row (fallback: alpha row) through castSelfAs, castMeleeAs and fire with the slot cooldown saved and restored; emit `assistCast` only when the cooldown cell changed; the caller team's `pressUsed` is saved and restored. Phase `staying` until call + `stayTicks`, then `assistEnded` left. A KO swap (assistant no longer benched or dead) ends it at once with koSwap.
- Rest pause: `restSystem` skips the current assistant (timer re-arms). Round reset: `resetAssists` emits roundReset and zeroes each team's AssistT block; variants kept. Helpers live in `arcade/assist-phase.ts` (import-light, avoids a rest.ts/swap.ts/assist.ts cycle).

Decisions (defaults): the assistant heals itself through the normal cast path; a guard-held caller fizzles the cast but the cooldown stays spent (no `assistCast`); melee uses the normal damage, box and wind-up with the cooldown restored, no assist scaling (x1.5 damage taken is S9); meter on an assist cast is kept; the assist cooldown resets to 0 on round reset.

acceptance: new `assist-cast.test.ts` (fails without the change); Classic and flag-off hashes identical; no fixture moves.
