---
status: done
added: 2026-12-26
priority: medium
sim: no
size: S
---

# Team moves measured together: assist with feint GO, counter-swap NO-GO

The partner assist, the counter-swap and the Guard feint had each passed alone. This checks them together, as a game would have them.

## Outcome

2v2 on the PC, 64 seeds for each of two seed bases (1001 and 5001), code 822191297, every flag off as the control. Bar 5.0 pp on the average of the two bases.

| Flags on | Largest average changes | Verdict |
| --- | --- | --- |
| Assist, Guard feint | quarrak -2.4, glimmaw +2.0, zephra +1.8 | GO |
| Assist, Guard feint, counter-swap | brazgor -5.1, wispera -4.9, ishimi -4.7 | NO-GO |

- The miss is narrow, and brazgor ends nearer to even (55.6% to 50.5%), but the bar was set before the run and is kept. `COUNTER_SWAP_ENABLED` and `ARCADE_AI_COUNTER_SWAP_ON` stay false.
- This replaces the counter-swap GO of [counter-swap-remeasure-1225](counter-swap-remeasure-1225.md), which was for the counter-swap alone.
- Next: the partner assist go-live ([mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md), S17b).

Not measured: 3v3 with more than one of these moves on, and how often the AI uses each move. No flag was flipped.
