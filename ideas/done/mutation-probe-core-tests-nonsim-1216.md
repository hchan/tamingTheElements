---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of src/game/app helper tests (second pass)

Method: one hand mutation per run on a pure module, only its sibling test run (non-zero count), then `git checkout -- <file>`. 27 mutations over 7 modules
not in any earlier probe table (lobby-ping, mode-scaling, match-outcome, board-held, board-lines, board-reach, lead-names). 21 killed by the existing tests; 6 survived.
New tests: `src/game/app/nonsim-mutation-probes.test.ts`.

| module | mutation | before | test added |
|---|---|---|---|
| lobby-ping | `PING_NEAR_MAX = 7` | survived (test only used the constant) | literal 6/7/15/16 bucket edges; now killed |
| mode-scaling | `Math.floor` to `Math.ceil` | survived (table is neutral 1000) | temporary 750 table, 5 -> 3, 1 -> 0; now killed |
| mode-scaling | `amount <= 0` to `< 0` | survived | none: equivalent (floor(0) is 0) |
| board-lines | `plural` `n === 1` to `n <= 1` | survived (no zero-count case) | "0 targets", "0 turns"; now killed |
| board-lines | cursor `health ?? 0` to `?? 1` | survived | cursor with no health reads "0 health"; now killed |
| board-reach | `targetId !== -1` to `> -1` | survived | none: equivalent (ids are -1 or >= 0) |

Killed without change: lobby-ping (clamp 255, `rttMs > 0`, Fair edge, `hint >= 1`), mode-scaling (non-finite guard), match-outcome (both conditions),
board-held (press de-dup, blur clears held and pressed, drain resets), board-lines (reach zero/contest, article a/an, plus 1 reach, winner, concede side),
board-reach (turn override, pieceId filter), lead-names (Attack fallback, Snag slot).
