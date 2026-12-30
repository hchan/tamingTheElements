---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# Enter or Space held from a chat send or a Resume press attacks in the fight

Sending an online chat line with Enter, or pressing Resume with Enter or Space, hands the keys back to the fight. Held on,
the key's auto-repeat counted as held, so the hero attacked until it was let go.

## Outcome

A Space or Enter repeat now counts only when its first press was the fight's (`game/input/keyboard-agent.ts`). One held
in the fight across a focus loss still comes back. Test: `src/game/app/held-press-into-fight-1230.dom.test.ts` (3 of its
5 cases failed before the fix). Not checked: a real browser or a real online match.
