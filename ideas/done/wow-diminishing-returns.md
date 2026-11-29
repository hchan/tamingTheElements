---
status: done
added: 2026-11-12
---

Status: DR wards per CC bucket are in the sim (CcBucket, 31b68fc5a); Verified 2026-11-29: daze, ice, knockdown and silence have DR tests; Snag has a flat 75-tick immunity (NO SNAG chip), not bucket DR; no visible DR icon exists and the view cannot supply one without a src/core change, filed as cc-dr-view-indicator.md.

# Diminishing returns on stuns and roots

Source of the idea: World of Warcraft arena PvP. WoW's CC rule: the same effect on a target halves its length, then immunity, with a reset window (about 16 to 20 s in recent patches, per the Warcraft Wiki). The window starts when the effect ends, and DR belongs to the target. Apply it to Snag, freeze and stun so chain-CC cannot lock a hero out. Needs a visible DR icon (not colour alone). Sim change: per-entity counters in an Int32Array.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27
