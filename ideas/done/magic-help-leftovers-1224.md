---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# magic-help-leftovers-1224

Found while building magic-help-guide-1224. All three only matter once `MAGIC_ENABLED` is on.

- `src/ui/screens/guide.ts`: the Element ability intro says "Always ready on its own cooldown", which is wrong when spells also cost orbs.
- `src/game/hud/status-icons.ts`: a Freeze victim shows the chip `SNAGGED`, with its meter scaled to the Snag root length, not the Freeze length.
- The Tour's last boss (`eternal-void`, AI only) can still cast Remove on the player's traps, and no player text explains it.

Files: src/ui/screens/guide.ts, src/game/hud/status-icons.ts

Test: guide intro and chip wording with the switch on and off

Acceptance: no wrong text with magic on; banned words absent

## Outcome

Text changes only with `MAGIC_ENABLED` on; with it off every string and chip is as before. No sim change. Not checked in a real game (the switch is off).

- Element intro: now says the ability costs magic orbs and has its own cooldown. Test: src/ui/screens/help-magic.dom.test.ts.
- Freeze root chip: reads FREEZE (the word a Tornado hit already uses, "cannot walk"; FROZEN already means "next hit breaks it") with its meter over the Freeze length. The view tells the roots apart from the events (water's cast follows its root), in src/game/hud/freeze-root.ts. Test: src/game/hud/freeze-root.test.ts.
- One Freeze description for the tooltip, the Guide card and the Help row (`FREEZE_TEXT`). Test: src/ui/screens/help-magic.dom.test.ts.
- The Tour's last boss casting Remove: accepted: AI-only boss.
