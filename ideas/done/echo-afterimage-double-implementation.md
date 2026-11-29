---
status: done
added: 2026-11-29
---

# Echo idle afterimage exists twice on main

- `src/game/fx/echo-afterimage.ts` (mounted by `defence-view.ts`, period 125 ticks, FlashGate, own pool of 2, art-director tuned: alpha 0.34, tint 0xa9c4ee, FILL tint) already throws Echo's idle ghost.
- Commit 85cc01f68 (IA10) added a second one in `src/game/views/pose-layer.ts` (`echoGhostDue` from `idle-motif.ts`, drawn by `PoseVfx.afterimage`, element-tinted, any hero whose idle look signature is `afterimage`, so Hyalia too).
- Both run on the same hero, so Echo likely throws two ghosts per period. Decide which to keep (the fx module has the tuned look and `echoState` probe; the pose-layer one is Arcade-only and also covers Hyalia) and delete the other plus its test.
- A screenshot spec cannot use `arena.defence().ghosts`: that counts charge/dash ghosts only. The Echo probe is `echoState(scene)` in `echo-afterimage.ts`, not exposed on `__TTE__`; expose it (view-only) before writing the screenshot spec. Spec attempt on branch echo-afterimage (e692438de) timed out at 400 single-tick steps, then read 0 ghosts with the wrong probe.

Result: kept src/game/fx/echo-afterimage.ts (tuned look, echoState probe). The pose-layer ghost now skips Echo (`c.sprite !== ECHO_SPRITE`) and stays for Hyalia only; its test now covers Hyalia plus a no-double Echo test.
