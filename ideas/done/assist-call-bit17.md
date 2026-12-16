---
status: done
added: 2026-12-16
priority: high
size: L
sim: yes (dark, hash-neutral with yAssist off; SIM_VERSION stays 166)
---

# Assist call on input bit 17 (S7 of mvc-variable-assist)

Parent: `mvc-assist-sim-chain` (FUN-DESIGN 2.31b).

- `Cmd.assist = 1 << 17`, `CMD_MAX = 0x3ffff`; `ARCADE_CMD_BITS` unchanged; `inputMaskFor` ORs the bit only for Arcade + `yAssist`.
- Arcade input buffer stores the bit-17 rise in `AssistT.pressTick` (dropped during a super freeze, kept through hit-stop).
- `assistStep` (run after the tag loop in the swap system): a pending press (8-tick buffer) calls the assist when in fight, phase none and `assistCallAllowed`; sets readyAt now+600, assistant, phase entering for 12 ticks, emits `assistCalled`; stub phase end emits `assistEnded` until S8.
- `SwapBlock.assisting = 128` while an assist phase runs; a same-tick tag wins and clears the press.
- Owner decisions: no SIM_VERSION bump, 8-tick buffer, super freeze drops the press, gate on the yAssist flag alone.

acceptance: new `src/core/sim/systems/arcade/assist-call.test.ts` (fails without the change); flag off in Arcade and Classic leaves every tick hash identical with bit 17 OR-ed into every input; no fixture or golden moves.
