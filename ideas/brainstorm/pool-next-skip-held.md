---
status: idea
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check --next skips held and parked ideas

`pnpm pool:check --next` should not suggest ideas that cannot be launched: sim-held ideas while the sim claim is held or the night is NOT PUSHED, owner-parked ideas (`blocked-by: owner`), Archon ideas, gems ideas, and ideas already shipped (a merge for the slug exists on main). Add a test with a fixture ideas folder covering each skip reason.
