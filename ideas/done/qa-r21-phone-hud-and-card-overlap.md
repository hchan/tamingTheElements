---
status: done
added: 2026-11-14
shipped: closed as obsolete 2026-11-27 (owner dropped phone work); the name/life text size shipped in phone-hud-name-size, First Blood card overlap covered by qa-r16, qa-r30, qa-r34; no open desktop item.
---

# Phone (844x390): HUD still small, joystick covers the play field

`p-fire-b-fightbanner.png`: Life and SUPER text is readable but small (about 9 px effective); the HUD only spans the middle 60%
of the width, leaving empty bars at both sides above the stage. The virtual joystick (bottom left) sits over the playfield
where the player hero usually stands, and the 11-slot ability bar leaves little vertical space; the fighters are small.
Ideas: stretch the HUD to the full width with bigger name/life text, dock the joystick lower into the letterbox, and
reduce the ability bar to the used slots on touch. Check that the First Blood card (r20 fix) no longer overlaps names:
in my run it was not shown after the first fight, so verify on a fresh profile.

Update 2026-11-14: the name/life/SUPER text size part is done, see ideas/done/phone-hud-name-size.md. Joystick placement, full-width HUD and the ability bar are still open.
