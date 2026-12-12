---
status: done
added: 2026-11-29
priority: medium
---
# Online P2 live two-client check

Verify by hand that the online guest (team 1) sees their own HUD, after the swap-feedback, announceEarlyTag and runLineFor side fixes
(follow-up of online-p2-action-bar-side).

Steps (headless only; relay address from env, never printed or committed):
1. Start two clients on one match through `tools/live-match.ts` (or two headless Playwright pages): one host (P1), one guest (P2, side 1).
2. On the guest, press Tag during the bench cooldown and expect the live region "Tag ready in N seconds." from the guest's own clock.
3. On the guest, press Swap while it is refused, Super with an empty meter, Charge while stunned and Run during its cooldown. The refusal lines must describe the guest's hero and meter, not the host's.
4. Repeat on the host to confirm side 0 is unchanged.
5. Screenshot both HUDs; the guest's action bar, meter and refusal notice must match the guest's team.

Known gap: touch-controls still hardcodes team 0 (phone work is dropped).

## Progress (guest side feeds)
- 2026-12-10: `feedCleanse` and `pollLowHealth` now follow the local side (guest hears its own low-health warning, its own tag-in clears the swap notice); see ideas/done/online-guest-side-feeds.md. Live two-client check still open.

Done 2026-12-12: merged into lobby-09-live-smoke (the remaining items are live-relay or backend only).
