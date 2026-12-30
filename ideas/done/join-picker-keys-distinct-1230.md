---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# The friend's picker never gives move left and pick the same key

## Goal

Find rebinding faults that affect a second player on the keyboard.

## Outcome

With Player 1 on U and O (and J free), the friend's picker read "J and L move, J picks" and J only picked. Move left is now
the next free key (I). Test, seen failing first: `src/game/app/join-in-keys-distinct.test.ts`. No browser run.

## Files

- `src/game/app/join-in-keys.ts`
