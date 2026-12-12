---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
---

# Bench heal: a dedicated key

Slice of [support-bench-heal](../brainstorm/support-bench-heal.md). New `benchHeal` game action ("Bench Heal", Arcade only) sending Cmd.elemental | Cmd.down (the chord's bits, no sim change). Default key BracketLeft (every letter is taken by P1, Player 2 or the SF preset).

Done: GameAction benchHeal (bindings.ts, key-map.ts, plus a forced one-liner in local-two.ts P2_BINDINGS: BracketRight). Test in arcade-bindings.test.ts. No pad row.
