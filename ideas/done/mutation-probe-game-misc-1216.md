---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of hold-lerp, replay cursor, viewport and cinematics chain

32 one-line mutations applied by hand (perl), only the sibling tests run, then reverted by `git checkout -- <file>`. webgl-check had no survivors. 13 survivors got cases in four new `*-mutation-probes.test.ts` files; all go red with the mutation. Equivalent survivors left: hold-lerp `since = 1` vs 2 (capped by min(1, ...)), cursor `expected ?? 0`, `in1[t] ?? 0`, `t > total` (unreachable), viewport outer `Math.max(LOGICAL_WIDTH, max)`, baseSize `&&` to `||`. No real bugs found.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| hold-lerp | MAX_JUMP 8 to 9, `>` to `>=` | held jump of 8 kept, 9 resets |
| cursor | checkpoint `% HASH_INTERVAL === 1`; `in1.length < n` | bad hashes[1] diverges at HASH_INTERVAL; longer in1 throws |
| viewport | `ratio < 1.5`; `Math.round`; `w >= 0` | pickResolution(1.5); wideViewWidth(1801,720,4000)=1800; phoneBoost at width 0 |
| chain | avatar parity/half, eyes 0.4, grow 1.5, spin 40, VOICE_MS | rect/tween/wait asserts |
